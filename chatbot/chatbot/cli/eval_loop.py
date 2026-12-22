"""Lệnh `evalLoop start|stop|status`: chạy nền `eval` theo hạn mức Groq (evaluation/loop.py)."""

import argparse
import os
import signal
import subprocess
import sys
from pathlib import Path

from chatbot.cli.evaluate import add_run_options
from chatbot.cli.paths import DATA_DIR
from chatbot.evaluation.loop import EvalLoop, LoopState, stamp, stop_loop
from chatbot.evaluation.store import RunStore, read_jsonl


def stage_counts(store: RunStore, total: int) -> dict[str, int]:
    done = {stage: len(store.rows(stage)) for stage in ("understand", "retrieve", "rerank", "judge")}
    answers = store.rows("generate").values()
    # Câu trả lời lỗi được chạy lại một lần nữa qua `eval --stages generate`, vòng lặp không tự quay lại
    to_judge = sum(not row["canned"] and not row["error"] for row in answers)
    return {**done, "generate": len(answers), "toJudge": to_judge, "total": total}


def eval_command(args: argparse.Namespace) -> list[str]:
    options = ["--name", args.name, "--split", args.split, "--variant", args.variant]
    options += [
        "--reserve",
        str(args.reserve),
        "--judge-model",
        args.judge_model,
        "--results",
        str(args.results),
    ]
    options += ["--system", args.system, "--goldset", str(args.goldset)]
    return [sys.executable, "-m", "chatbot.cli", "eval", *options]


def work(args: argparse.Namespace, state: LoopState) -> None:
    held = state.lock()
    if held is None:
        sys.exit("evalLoop đang chạy rồi")
    total = sum(item["split"] == args.split for item in read_jsonl(args.goldset))
    store = RunStore(args.results / args.name)
    loop = EvalLoop(
        eval_command(args), lambda: stage_counts(store, total), args.batch, args.pause, store.folder, stamp
    )
    signal.signal(signal.SIGTERM, loop.request_stop)
    signal.signal(signal.SIGINT, loop.request_stop)
    stamp(f"bắt đầu {args.name} pid {os.getpid()} trong {Path.cwd()}")
    loop.run()
    held.close()


def start(args: argparse.Namespace, state: LoopState) -> None:
    if pid := state.running_pid():
        sys.exit(f"evalLoop đang chạy rồi (pid {pid})")
    command = [
        sys.executable,
        "-m",
        "chatbot.cli",
        "evalLoop",
        "work",
        *sys.argv[sys.argv.index("start") + 1 :],
    ]
    with state.log_file.open("a") as log:
        # Phiên riêng: đóng terminal không kéo theo tiến trình nền
        child = subprocess.Popen(
            command, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True
        )
    print(f"đã chạy nền pid {child.pid}, log {state.log_file}")


def run(args: argparse.Namespace) -> None:
    state = LoopState(args.state)
    if args.action == "stop":
        print(stop_loop(state))
    elif args.action == "status":
        pid = state.running_pid()
        print(f"đang chạy (pid {pid})" if pid else "không chạy")
    elif not (args.name and args.split):
        sys.exit("cần --name và --split")
    else:
        {"start": start, "work": work}[args.action](args, state)


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("evalLoop", help="chạy nền eval qua nhiều ngày theo hạn mức Groq")
    parser.add_argument("action", choices=("start", "stop", "status", "work"))
    parser.add_argument("--batch", type=int, default=8, help="số câu tối đa mỗi đợt understand / generate")
    parser.add_argument("--pause", type=float, default=7200, help="giây nghỉ khi hết lượt gọi")
    parser.add_argument("--state", type=Path, default=DATA_DIR / "evalLoop", help="thư mục pid, khóa, log")
    add_run_options(parser, required=False)
    parser.set_defaults(handler=run)
