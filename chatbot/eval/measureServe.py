"""Bật chatbot như `serve` (cổng 8002) và đo embed + truy xuất ngay trong tiến trình đó. Không gọi Groq.

    CHATBOT_MODE=live RERANK=none uv run --env-file .env python eval/measureServe.py

Khác measureEncode.py: chỉ có một bản bge-m3 trong máy, và có giữ ấm.
Chatbot vẫn phục vụ người dùng trong lúc đo.
"Hết thời gian giữ ấm" được giả lập bằng cách đóng khoảng giữ ấm rồi để yên IDLE giây, không chờ đủ 30 phút.
Ghi eval/results/serveLatency.json sau mỗi lượt đo; đo xong thì chatbot vẫn chạy tiếp.
"""

import asyncio
import json
import logging
import os
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

import uvicorn

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE)]

from measureEncode import swap_state  # noqa: E402

from chatbot import factory  # noqa: E402
from chatbot.api.app import create_app  # noqa: E402
from chatbot.config.settings import get_settings, require  # noqa: E402
from chatbot.evaluation.store import read_jsonl  # noqa: E402
from chatbot.schemas.chat import ChatRequest, Understanding  # noqa: E402
from chatbot.spike.probes import footprint_mb  # noqa: E402

OUT = HERE / "results/serveLatency.json"
IDLE = 240
# Thời gian từ lúc mở trang chat tới lúc câu hỏi tới bước truy xuất (gõ câu + bước hiểu câu hỏi)
TYPING = 8
PLAN = [("burst", 0)] * 22 + [("warm40s", 40)] * 20 + [("warm4m", IDLE)] * 10
PLAN += [("cold", IDLE), ("prewarmed", IDLE)] * 6


def turns() -> list[tuple[ChatRequest, Understanding]]:
    items = {item["id"]: item for item in read_jsonl(HERE / "goldset.jsonl")}
    found = []
    for row in read_jsonl(HERE / "results/dev/understand.jsonl"):
        understanding = Understanding(**row["understanding"])
        if understanding.intent != "outOfScope":
            found.append((ChatRequest(message=items[row["id"]]["question"]), understanding))
    return found


def eval_running() -> bool:
    return bool(subprocess.run(["pgrep", "-f", "chatbot.cli eval --name"], capture_output=True).stdout)


async def probe(deps, queue) -> None:
    questions, rows = turns(), []
    await deps.search_rag(*questions[0])
    for index, (mode, idle) in enumerate(PLAN):
        # Khoảng giữ ấm mở như vừa có người chat, hoặc đóng như đã hết 30 phút
        if mode in ("burst", "warm40s", "warm4m"):
            deps.warmer.note_chat()
        else:
            deps.warmer._last_chat = None
        await asyncio.sleep(idle)
        if mode == "prewarmed":
            deps.warmer.request()
            await asyncio.sleep(TYPING)
        busy, before, start = len(queue), swap_state(), time.perf_counter()
        await deps.search_rag(*questions[index % len(questions)])
        ms, after = round((time.perf_counter() - start) * 1000, 1), swap_state()
        rows.append(
            {
                "at": f"{datetime.now():%H:%M:%S}",
                "mode": mode,
                "ms": ms,
                "swapUsedMb": after["swapUsedMb"],
                "swapins": after["swapins"] - before["swapins"],
                "footprintMb": footprint_mb(os.getpid()),
                "chatRunning": busy,
                "evalRunning": eval_running(),
            }
        )
        report = {
            "date": f"{datetime.now():%Y-%m-%d}",
            "idleSeconds": IDLE,
            "typingSeconds": TYPING,
            "rows": rows,
        }
        OUT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print("PROBE", rows[-1], flush=True)
    deps.warmer.note_chat()
    print("PROBE XONG", flush=True)


async def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    settings = get_settings()
    require(settings.key, "CHATBOT_KEY")
    deps = factory.make_chat_deps(settings)
    app = create_app(settings, deps=deps)
    config = uvicorn.Config(app, host="127.0.0.1", port=8002, limit_concurrency=20, timeout_keep_alive=5)
    server = uvicorn.Server(config)
    task = asyncio.create_task(probe(deps, app.state.queue))
    await server.serve()
    task.cancel()


if __name__ == "__main__":
    asyncio.run(main())
