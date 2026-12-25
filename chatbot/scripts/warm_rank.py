"""Cho ai/ mã hóa trước mọi học bổng còn mở, chạy một lần sau khi bật ai/ với RANK_MODEL=embed.

Chạy trong chatbot/: uv run --env-file .env.mcp python -m scripts.warm_rank
Trên máy 8 GB lượt đầu mất gần 5 giây, đúng trần của recommendScholarships, nên không làm trước thì câu hỏi
đầu tiên có thể chỉ được xếp theo hạn nộp. Chỉ đọc Postgres; hồ sơ gửi đi là hồ sơ rỗng.
"""

import time

import httpx

from chatbot.config.settings import McpSettings
from chatbot.data.open_filter import vn_today
from chatbot.factory import connector
from chatbot.mcp.rank_client import to_rank_item
from chatbot.mcp.search import degrees_of
from chatbot.mcp.server import SESSION_OPTIONS
from chatbot.mcp.store import RANK_COLUMNS, Store

# Lô nhỏ và hạn dài: ở đây không có ai đang đợi câu trả lời
BATCH, BATCH_SECONDS, READY_SECONDS = 50, 60, 60


def wait_ready(client: httpx.Client, seconds: float = READY_SECONDS) -> str:
    end = time.monotonic() + seconds
    while True:
        try:
            health = client.get("/health").raise_for_status().json()
            if health["ready"]:
                return health["model"]
        except httpx.TransportError:
            pass
        if time.monotonic() > end:
            raise SystemExit("ai/ chưa sẵn sàng, xem ai/README.md")
        time.sleep(0.2)


def warm(client: httpx.Client, key: str, items: list[dict]) -> None:
    for start in range(0, len(items), BATCH):
        body = {"profile": {}, "items": items[start : start + BATCH], "options": {"limit": 1}}
        client.post("/v1/rank", json=body, headers={"x-internal-key": key}).raise_for_status()


def main() -> None:
    settings = McpSettings()
    records = Store(connector(settings, options=SESSION_OPTIONS)).open_rows(vn_today(), RANK_COLUMNS)
    items = [to_rank_item(record, degrees_of(record)) for record in records]
    with httpx.Client(base_url=settings.rank_url, trust_env=False, timeout=BATCH_SECONDS) as client:
        model, start = wait_ready(client), time.monotonic()
        warm(client, settings.rank_key, items)
    print(f"{model}: {len(items)} học bổng, {time.monotonic() - start:.1f} giây")


if __name__ == "__main__":
    main()
