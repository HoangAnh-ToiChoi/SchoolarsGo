"""Chạy nền eval qua nhiều ngày: từng đợt nhỏ theo hạn mức Groq, dừng / chạy lại được bất cứ lúc nào.

Mỗi giai đoạn là một tiến trình con (`chatbot.cli eval --stages …`): thoát là nhả hết model. Tiến độ nằm trong
các file .jsonl của lượt chạy, nên tắt máy giữa chừng chỉ mất câu đang chạy dở.
"""

import fcntl
import json
import os
import signal
import subprocess
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

QUOTA_EXIT = 2
BLOCKED_EXIT = 3
POLL_S = 2.0
# Swap ăn vào ổ đĩa: thiếu chỗ thì chưa nạp model; tụt sâu khi đang chạy thì dừng tiến trình con
MIN_FREE_MB = 2500
ABORT_FREE_MB = 1200
KILL_AFTER_S = 15.0


@dataclass
class LoopState:
    """Đường dẫn khóa, pid, log của tiến trình nền."""

    folder: Path

    def __post_init__(self) -> None:
        self.folder.mkdir(parents=True, exist_ok=True)

    @property
    def pid_file(self) -> Path:
        return self.folder / "loop.pid"

    @property
    def log_file(self) -> Path:
        return self.folder / "loop.log"

    def lock(self):
        """Khóa giữ tới khi tiến trình thoát: hai vòng lặp cùng ghi một lượt sẽ gọi Groq trùng câu."""
        handle = self.pid_file.open("a+")
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            handle.close()
            return None
        handle.seek(0)
        handle.truncate()
        handle.write(str(os.getpid()))
        handle.flush()
        return handle

    def running_pid(self) -> int | None:
        # Hỏi khóa chứ không tin số pid: pid cũ có thể đã thuộc về chương trình khác
        if not self.pid_file.exists():
            return None
        with self.pid_file.open("r+") as handle:
            try:
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                return int(handle.read() or 0) or None
            return None


def stop_loop(state: LoopState, timeout: float = 40.0) -> str:
    pid = state.running_pid()
    if not pid:
        return "không có tiến trình nào đang chạy"
    os.kill(pid, signal.SIGTERM)
    deadline = time.time() + timeout
    while time.time() < deadline:
        if not state.running_pid():
            return f"đã dừng (pid {pid})"
        time.sleep(0.2)
    raise RuntimeError(f"pid {pid} chưa thoát sau {timeout:.0f} s")


def free_mb(path: Path) -> int:
    stat = os.statvfs(path)
    return stat.f_bavail * stat.f_frsize // 2**20


@dataclass
class EvalLoop:
    command: list[str]
    count: Callable[[], dict[str, int]]
    batch: int
    pause_s: float
    folder: Path
    log: Callable[[str], None] = print
    child: subprocess.Popen | None = field(default=None, init=False)
    stopping: bool = field(default=False, init=False)

    def request_stop(self, *_: object) -> None:
        self.stopping = True

    def sleep(self, seconds: float) -> None:
        # So giờ đồng hồ: máy ngủ rồi thức thì tính cả thời gian ngủ (hạn mức Groq vẫn hồi trong lúc đó)
        until = time.time() + seconds
        while time.time() < until and not self.stopping:
            time.sleep(min(POLL_S, max(until - time.time(), 0)))

    def stop_child(self) -> None:
        self.child.terminate()
        try:
            self.child.wait(KILL_AFTER_S)
        except subprocess.TimeoutExpired:
            self.child.kill()
            self.child.wait()

    def run_stage(self, stage: str, limit: int = 0) -> int:
        extra = ["--limit", str(limit)] if limit else []
        self.child = subprocess.Popen([*self.command, "--stages", stage, *extra])
        while self.child.poll() is None:
            if self.stopping or free_mb(self.folder) < ABORT_FREE_MB:
                self.log(f"dừng giai đoạn {stage} (stopping={self.stopping}, đĩa {free_mb(self.folder)} MB)")
                self.stop_child()
                break
            time.sleep(POLL_S / 10)
        self.log(f"{stage}: mã thoát {self.child.returncode} · {json.dumps(self.count())}")
        return self.child.returncode

    def next_stage(self) -> tuple[str, int] | None:
        """Làm hết việc dở ở cuối dây chuyền trước, rồi mới hiểu thêm một đợt câu mới."""
        done = self.count()
        if done["judge"] < done["toJudge"]:
            return "judge", 0
        if done["generate"] < done["rerank"]:
            return "generate", self.batch
        if done["rerank"] < done["retrieve"]:
            return "rerank", 0
        if done["retrieve"] < done["understand"]:
            return "retrieve", 0
        if done["understand"] < done["total"]:
            return "understand", self.batch
        return None

    def run(self) -> bool:
        """True khi xong mọi câu; False khi bị yêu cầu dừng hoặc chạm trần chi tiêu."""
        failures = 0
        while not self.stopping:
            step = self.next_stage()
            if step is None:
                self.log("XONG mọi câu")
                return True
            stage, limit = step
            if stage in ("retrieve", "rerank") and free_mb(self.folder) < MIN_FREE_MB:
                self.log(f"đĩa còn {free_mb(self.folder)} MB, chưa nạp model")
                self.sleep(self.pause_s)
                continue
            code = self.run_stage(stage, limit)
            if self.stopping:
                break
            if code == BLOCKED_EXIT:
                self.log("Groq chặn vì chạm trần chi tiêu: tiến độ đã lưu, nâng trần rồi chạy lại lệnh start")
                return False
            if code == QUOTA_EXIT:
                self.sleep(self.pause_s)
            elif code != 0:
                # Lỗi lặp lại (mất mạng, Docker tắt): giãn dần, không quay vòng đốt lượt gọi
                failures += 1
                self.sleep(min(60 * 2**failures, 3600))
            if code in (0, QUOTA_EXIT):
                failures = 0
        self.log("đã dừng theo yêu cầu")
        return False


def stamp(text: str) -> None:
    print(f"{datetime.now():%Y-%m-%d %H:%M:%S} LOOP {text}", flush=True)
