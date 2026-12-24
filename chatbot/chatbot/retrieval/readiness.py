"""Kho tra cứu có dùng được không, cho /health: Express báo "chế độ cơ bản" trước khi người dùng gửi câu hỏi.

Không hỏi thử LLM: tốn token mỗi lần mở trang chat. LLM hỏng thì lượt chat báo lỗi, Express tự chuyển.
"""

import asyncio
import logging
import time
from collections.abc import Callable

import psycopg
from qdrant_client import QdrantClient

logger = logging.getLogger("scholarsgo.chatbot")

# Express chờ /health tối đa 5 s
CHECK_TIMEOUT = 3.0
# /health không cần chữ ký: gọi dồn cũng chỉ kiểm một lần mỗi 10 s
CACHE_SECONDS = 10.0


class ReadyCheck:
    def __init__(
        self,
        connect: Callable[[], psycopg.Connection],
        qdrant: QdrantClient,
        collection: str,
        timeout: float = CHECK_TIMEOUT,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._connect, self._qdrant, self._collection = connect, qdrant, collection
        self._timeout, self._clock = timeout, clock
        self._checked_at = 0.0
        self._task: asyncio.Task[bool] | None = None

    async def __call__(self) -> bool:
        if self._task is None or self._clock() - self._checked_at >= CACHE_SECONDS:
            self._checked_at = self._clock()
            self._task = asyncio.create_task(self._probe())
        # shield: một người gọi ngắt kết nối không hủy lượt kiểm mà người khác đang chờ
        return await asyncio.shield(self._task)

    async def _probe(self) -> bool:
        checks = asyncio.gather(asyncio.to_thread(self._has_rows), asyncio.to_thread(self._has_chunks))
        try:
            rows, chunks = await asyncio.wait_for(checks, self._timeout)
        except Exception as exc:
            logger.error("not ready: %s", type(exc).__name__)
            return False
        if not (rows and chunks):
            logger.error("not ready: rows=%s chunks=%s", rows, chunks)
        return rows and chunks

    def _has_rows(self) -> bool:
        with self._connect() as connection:
            # Quên chạy migrate thì không lượt nào ghi được số đo và trần số lượt mỗi ngày tự tắt: coi là hỏng
            connection.execute("SELECT wrong_days FROM turn_metrics LIMIT 0")
            return connection.execute("SELECT EXISTS (SELECT 1 FROM scholarships)").fetchone()[0]

    def _has_chunks(self) -> bool:
        return self._qdrant.count(self._collection, exact=False).count > 0
