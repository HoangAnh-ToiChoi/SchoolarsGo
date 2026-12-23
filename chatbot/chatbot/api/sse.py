import asyncio
import json
from collections.abc import AsyncIterator

# Dòng chú thích của SSE, bên đọc bỏ qua: chỉ để Express biết laptop còn sống khi nạp lại model hay chờ LLM
PING = ": ping\n\n"
PING_SECONDS = 2.0


def format_sse(item: dict) -> str:
    data = json.dumps(item["data"], ensure_ascii=False, separators=(",", ":"))
    return f"event: {item['event']}\ndata: {data}\n\n"


async def with_pings(chunks: AsyncIterator[str], seconds: float = PING_SECONDS) -> AsyncIterator[str]:
    """Chuyển nguyên `chunks`, xen PING sau mỗi `seconds` im lặng.

    Cả luồng gốc chạy trong một task: contextvar của turn_metrics đặt ở đầu lượt phải còn thấy ở cuối lượt.
    """
    pending: asyncio.Queue[str | None] = asyncio.Queue()

    async def pump() -> None:
        try:
            async for chunk in chunks:
                pending.put_nowait(chunk)
        finally:
            pending.put_nowait(None)

    task = asyncio.create_task(pump())
    try:
        while True:
            try:
                chunk = await asyncio.wait_for(pending.get(), seconds)
            except TimeoutError:
                yield PING
                continue
            if chunk is None:
                break
            yield chunk
        await task
    finally:
        # Người dùng ngắt kết nối: dừng luồng gốc, phần dọn dẹp của nó (trả vé, ghi số đo) vẫn chạy trong task
        task.cancel()
