"""Đo thời gian tới chữ đầu tiên như người dùng thấy, gọi chatbot đang chạy qua ngrok (mã T5). Gọi Groq thật.

    uv run --env-file .env python eval/measureE2e.py --url https://<tên miền ngrok>
    uv run --env-file .env python eval/measureE2e.py --url https://<tên miền ngrok> --idleRounds 10

Lượt một: 50 câu của devV2 hỏi lần lượt. Lượt hai: mỗi vòng để máy yên `--idleMinutes` rồi hỏi ngay, 10 vòng
mất khoảng 6 giờ. Trong lúc đó không ai được mở trang chat: chatbot giữ ấm model 30 phút sau lượt chat cuối,
và /health có ký cũng làm ấm model. Cần CHATBOT_KEY giống máy đang chạy chatbot. Không gồm phần Express cộng
thêm.

Ngưỡng và p50, p95 chỉ tính câu do model viết. Câu mẫu (chào hỏi, ngoài phạm vi) không gọi model đó nên luôn
nhanh, báo riêng. Các lượt này cũng ghi vào turn_metrics. Thoát mã 1 khi chưa đạt ngưỡng.
"""

import argparse
import asyncio
import json
import sys
import time
from datetime import datetime
from pathlib import Path

import httpx

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot.api.auth import sign  # noqa: E402
from chatbot.config.settings import get_settings, require  # noqa: E402
from chatbot.evaluation.metrics import percentile  # noqa: E402
from chatbot.evaluation.store import read_jsonl  # noqa: E402
from chatbot.graph.routing import RETRIEVAL_INTENTS  # noqa: E402

CALLER = "measure-e2e"
# Qua hết 30 phút giữ ấm (warm_window_seconds), cộng 5 phút để máy kịp đẩy model ra swap
IDLE_MINUTES = 35
MAX_P95_MS = 5000
MAX_IDLE_MS = 10_000


def signed(key: str, body: bytes) -> dict[str, str]:
    timestamp = str(int(time.time()))
    return {
        "x-timestamp": timestamp,
        "x-user-id": CALLER,
        "x-signature": sign(key, timestamp, CALLER, body),
        "content-type": "application/json",
        "ngrok-skip-browser-warning": "true",
    }


async def ask(client: httpx.AsyncClient, key: str, item: dict) -> dict:
    """Một lượt: thời gian tới chữ đầu tiên và tới hết, tính từ lúc gửi. Lượt không có chữ nào là lượt lỗi."""
    body = json.dumps({"message": item["question"], "history": item["history"]}).encode()
    start, first, last_event, intent = time.perf_counter(), None, "", None
    async with client.stream("POST", "/v1/chat", content=body, headers=signed(key, body)) as response:
        response.raise_for_status()
        async for line in response.aiter_lines():
            if line.startswith("event: "):
                last_event = line.removeprefix("event: ")
                if last_event == "token" and first is None:
                    first = time.perf_counter()
            elif last_event == "done" and line.startswith("data: "):
                intent = json.loads(line.removeprefix("data: "))["intent"]
    total = round((time.perf_counter() - start) * 1000)
    ok = first is not None and last_event == "done"
    return {
        "id": item["id"],
        "ok": ok,
        "intent": intent,
        "firstMs": round((first - start) * 1000) if first else None,
        "ms": total,
    }


async def burst(client: httpx.AsyncClient, key: str, items: list[dict]) -> list[dict]:
    return [await ask(client, key, item) for item in items]


async def after_idle(client: httpx.AsyncClient, key: str, items: list[dict], minutes: float) -> list[dict]:
    rows = []
    for item in items:
        await asyncio.sleep(minutes * 60)
        rows.append(await ask(client, key, item))
        print(rows[-1])
    return rows


def timing(rows: list[dict]) -> dict:
    firsts = [row["firstMs"] for row in rows]
    return {
        "n": len(rows),
        "firstP50": percentile(firsts, 0.5),
        "firstP95": percentile(firsts, 0.95),
        "firstMax": max(firsts, default=None),
        "totalP95": percentile([row["ms"] for row in rows], 0.95),
    }


def summary(rows: list[dict], idle: bool) -> dict:
    """Lượt lỗi không có thời gian nên phải đếm riêng, không để p95 đẹp lên vì thiếu nó."""
    done = [row for row in rows if row["ok"]]
    generated = timing([row for row in done if row["intent"] in RETRIEVAL_INTENTS])
    failed = len(rows) - len(done)
    slowest, limit = (generated["firstMax"], MAX_IDLE_MS) if idle else (generated["firstP95"], MAX_P95_MS)
    return {
        "n": len(rows),
        "failed": failed,
        "generated": generated,
        "canned": timing([row for row in done if row["intent"] not in RETRIEVAL_INTENTS]),
        "passed": not failed and slowest is not None and slowest <= limit,
    }


async def main(args: argparse.Namespace) -> int:
    key = require(get_settings().key, "CHATBOT_KEY")
    items = read_jsonl(HERE / "devV2.jsonl")
    idle = args.idleRounds > 0
    async with httpx.AsyncClient(base_url=args.url, timeout=httpx.Timeout(90, connect=10)) as client:
        if idle:
            rows = await after_idle(client, key, items[: args.idleRounds], args.idleMinutes)
        else:
            rows = await burst(client, key, items)
    result = summary(rows, idle)
    # Không ghi tên miền ngrok: file kết quả nằm trên GitHub công khai
    waited = args.idleMinutes if idle else None
    out = {
        "date": datetime.now().isoformat(timespec="minutes"),
        "idleMinutes": waited,
        **result,
        "rows": rows,
    }
    path = HERE / f"results/e2e{'Idle' if idle else ''}.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=1))
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="đo thời gian tới chữ đầu tiên qua ngrok")
    parser.add_argument("--url", required=True)
    parser.add_argument("--idleRounds", type=int, default=0, help="số vòng để máy nghỉ rồi hỏi")
    parser.add_argument("--idleMinutes", type=float, default=IDLE_MINUTES, help="phải dài hơn lúc giữ ấm")
    sys.exit(asyncio.run(main(parser.parse_args())))
