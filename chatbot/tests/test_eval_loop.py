"""Chạy nền eval: thứ tự giai đoạn, trần mỗi đợt, lệnh dừng trên tiến trình thật."""

import os
import subprocess
import sys
import time

import pytest

from chatbot.evaluation.loop import EvalLoop, LoopState, stop_loop

CHILD = "import time; print('child', flush=True); time.sleep(60)"


def make_loop(tmp_path, counts: dict, command=None, **fields) -> EvalLoop:
    base = {"understand": 0, "retrieve": 0, "rerank": 0, "generate": 0, "judge": 0, "toJudge": 0, "total": 10}
    options = {"batch": 3, "pause_s": 0.0, "folder": tmp_path, "log": lambda text: None, **fields}
    return EvalLoop(command or [sys.executable, "-c", "pass"], lambda: {**base, **counts}, **options)


@pytest.mark.parametrize(
    ("counts", "step"),
    [
        ({}, ("understand", 3)),
        ({"understand": 5}, ("retrieve", 0)),
        ({"understand": 5, "retrieve": 5}, ("rerank", 0)),
        # Còn câu chờ trả lời thì chưa hiểu thêm câu mới: understand không ăn hết lượt của generate
        ({"understand": 5, "retrieve": 5, "rerank": 5, "generate": 1}, ("generate", 3)),
        ({"understand": 5, "retrieve": 5, "rerank": 5, "generate": 4, "toJudge": 2}, ("judge", 0)),
        ({"understand": 10, "retrieve": 10, "rerank": 10, "generate": 10}, None),
    ],
)
def test_next_stage(tmp_path, counts, step):
    assert make_loop(tmp_path, counts).next_stage() == step


def test_quota_exit_pauses_then_continues(tmp_path, monkeypatch):
    loop, codes, naps = make_loop(tmp_path, {}, pause_s=1800), [2, 0], []

    def run_stage(stage, limit=0):
        if len(codes) == 1:
            loop.stopping = True
        return codes.pop(0)

    monkeypatch.setattr(loop, "run_stage", run_stage)
    monkeypatch.setattr(loop, "sleep", naps.append)
    assert loop.run() is False
    assert naps == [1800]


def test_only_one_loop_and_stale_pid_is_ignored(tmp_path):
    state = LoopState(tmp_path)
    # pid cũ còn trong file nhưng không ai giữ khóa: không được coi là đang chạy (và không được kill)
    state.pid_file.write_text(str(os.getpid()))
    assert state.running_pid() is None
    assert stop_loop(state) == "không có tiến trình nào đang chạy"
    held = state.lock()
    assert state.running_pid() == os.getpid()
    assert LoopState(tmp_path).lock() is None
    held.close()
    assert state.running_pid() is None


def test_stop_ends_loop_and_its_child(tmp_path):
    script = f"""
import signal, sys
from pathlib import Path
from chatbot.evaluation.loop import EvalLoop, LoopState
state = LoopState(Path({str(tmp_path)!r}))
held = state.lock()
counts = dict(understand=0, retrieve=0, rerank=0, generate=0, judge=0, toJudge=0, total=1)
loop = EvalLoop([sys.executable, "-c", {CHILD!r}], lambda: counts, 1, 0, state.folder)
signal.signal(signal.SIGTERM, loop.request_stop)
loop.run()
"""
    log = tmp_path / "out.log"
    with log.open("w") as out:
        process = subprocess.Popen([sys.executable, "-c", script], stdout=out, stderr=subprocess.STDOUT)
    state = LoopState(tmp_path)
    deadline = time.time() + 20
    while "child" not in log.read_text() and time.time() < deadline:
        time.sleep(0.05)
    children = subprocess.run(
        ["pgrep", "-P", str(process.pid)], capture_output=True, text=True
    ).stdout.split()
    assert children, log.read_text()
    assert stop_loop(state, timeout=20) == f"đã dừng (pid {process.pid})"
    assert process.wait(5) == 0
    for child in children:
        with pytest.raises(ProcessLookupError):
            os.kill(int(child), 0)
