"""Đo thời gian tới chữ đầu tiên như người dùng thấy, gọi chatbot đang chạy qua ngrok (mã T5). Gọi Groq thật.

    uv run --env-file .env python eval/measureE2e.py --url https://<tên miền ngrok>
    uv run --env-file .env python eval/measureE2e.py --url https://<tên miền ngrok> --idleRounds 10

Lượt một: 50 câu của devV2 hỏi lần lượt. Lượt hai: mỗi vòng để máy yên `--idleMinutes`, gọi /health có ký như
khi có người mở trang chat, chờ 8 giây gõ câu, rồi hỏi. Cần CHATBOT_KEY giống máy đang chạy chatbot. Không gồm
phần Express cộng thêm. Các lượt này cũng ghi vào turn_metrics. Thoát mã 1 khi chưa đạt ngưỡng.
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

CALLER = "measure-e2e"
TYPING_SECONDS = 8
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
    start, first, last_event = time.perf_counter(), None, ""
    async with client.stream("POST", "/v1/chat", content=body, headers=signed(key, body)) as response:
        response.raise_for_status()
        async for line in response.aiter_lines():
            if line.startswith("event: "):
                last_event = line.removeprefix("event: ")
                if last_event == "token" and first is None:
                    first = time.perf_counter()
    total = round((time.perf_counter() - start) * 1000)
    ok = first is not None and last_event == "done"
    return {
        "id": item["id"],
        "ok": ok,
        "firstMs": round((first - start) * 1000) if first else None,
        "ms": total,
    }


async def burst(client: httpx.AsyncClient, key: str, items: list[dict]) -> list[dict]:
    return [await ask(client, key, item) for item in items]


async def after_idle(client: httpx.AsyncClient, key: str, items: list[dict], minutes: float) -> list[dict]:
    rows = []
    for item in items:
        await asyncio.sleep(minutes * 60)
        await client.get("/health", headers=signed(key, b""))
        await asyncio.sleep(TYPING_SECONDS)
        rows.append(await ask(client, key, item))
        print(rows[-1])
    return rows


def summary(rows: list[dict], idle: bool) -> dict:
    """Lượt lỗi không có thời gian nên phải đếm riêng, không để p95 đẹp lên vì thiếu nó."""
    firsts = [row["firstMs"] for row in rows if row["ok"]]
    failed = len(rows) - len(firsts)
    p95, worst = percentile(firsts, 0.95), max(firsts, default=None)
    within = bool(firsts) and (worst <= MAX_IDLE_MS if idle else p95 <= MAX_P95_MS)
    return {
        "n": len(rows),
        "failed": failed,
        "firstP50": percentile(firsts, 0.5),
        "firstP95": p95,
        "firstMax": worst,
        "totalP95": percentile([row["ms"] for row in rows if row["ok"]], 0.95),
        "passed": within and not failed,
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
    out = {"date": datetime.now().isoformat(timespec="minutes"), "idle": idle, **result, "rows": rows}
    path = HERE / f"results/e2e{'Idle' if idle else ''}.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=1))
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="đo thời gian tới chữ đầu tiên qua ngrok")
    parser.add_argument("--url", required=True)
    parser.add_argument("--idleRounds", type=int, default=0, help="số vòng để máy nghỉ rồi hỏi")
    parser.add_argument("--idleMinutes", type=float, default=5.5)
    sys.exit(asyncio.run(main(parser.parse_args())))
