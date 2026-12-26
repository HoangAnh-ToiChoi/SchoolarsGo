"""Chạy từng giai đoạn trên các câu còn thiếu. Hết hạn mức Groq thì chờ hoặc dừng, tiến độ đã nằm trên đĩa."""

import asyncio
import logging
from collections.abc import Awaitable, Callable

import httpx

from chatbot.evaluation.quota import QuotaExhausted
from chatbot.evaluation.stages import VARIANTS
from chatbot.evaluation.store import RunStore

logger = logging.getLogger("scholarsgo.eval")
# Giới hạn theo phút: chờ rồi gọi lại luôn. Dài hơn mức này là hết lượt trong ngày
MINUTE_LIMIT_S = 90.0
ERROR_ATTEMPTS = 3


def pending(items: list[dict], store: RunStore, stage: str) -> list[dict]:
    done = store.rows(stage)
    return [item for item in items if item["id"] not in done or done[item["id"]].get("error")]


async def call_with_quota(job: Callable[[], Awaitable[dict]], wait: bool) -> dict:
    while True:
        try:
            return await job()
        except QuotaExhausted as exc:
            if exc.retry_after > MINUTE_LIMIT_S and not wait:
                raise
            logger.info("%s", exc)
            await asyncio.sleep(exc.retry_after + 1)


async def run_stage(
    items: list[dict],
    store: RunStore,
    stage: str,
    job: Callable[[dict], Awaitable[dict]],
    wait: bool = False,
    on_error: Callable[[dict, str], dict] | None = None,
    limit: int = 0,
) -> int:
    """Trả số câu đã chạy. `on_error` dựng dòng lỗi sau ERROR_ATTEMPTS lần; không có thì ném lỗi ra ngoài."""
    todo = pending(items, store, stage)
    if limit:
        todo = todo[:limit]
    for number, item in enumerate(todo, start=1):
        for attempt in range(1, ERROR_ATTEMPTS + 1):
            try:
                store.append(stage, await call_with_quota(lambda item=item: job(item), wait))
                break
            except (httpx.HTTPError, ValueError) as exc:
                logger.warning("%s %s lần %d: %s", stage, item["id"], attempt, type(exc).__name__)
                if attempt == ERROR_ATTEMPTS:
                    if not on_error:
                        raise
                    store.append(stage, on_error(item, type(exc).__name__))
        logger.info("%s %d/%d %s", stage, number, len(todo), item["id"])
    return len(todo)


def available_variants(store: RunStore) -> tuple[str, ...]:
    retrieved, reranked = store.rows("retrieve"), store.rows("rerank")
    complete = all(item_id in reranked for item_id, row in retrieved.items() if row["candidates"])
    return VARIANTS if complete else ("none",)
