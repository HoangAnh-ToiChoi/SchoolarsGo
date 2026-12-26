"""Trần của một lượt gọi (spec 4.5), áp cho cả stdio lẫn HTTP."""

import asyncio
import threading
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager, suppress
from typing import TypeVar

import anyio

CALL_SECONDS = 10
CONNECT_SECONDS = 3
SQL_SECONDS = 3
RANK_SECONDS = 5
MAX_RUNNING = 4
MAX_WAITING = 20
WAIT_SECONDS = 5
Value = TypeVar("Value")


class Busy(Exception):
    """Hàng chờ đã đầy hoặc chờ quá lâu."""


class Gate:
    """Tối đa `running` lượt chạy cùng lúc, `waiting` lượt chờ, mỗi lượt chờ không quá `seconds` giây."""

    def __init__(
        self, running: int = MAX_RUNNING, waiting: int = MAX_WAITING, seconds: float = WAIT_SECONDS
    ) -> None:
        self._slots = anyio.Semaphore(running)
        self._max_waiting, self._seconds = waiting, seconds
        self._waiting = 0

    @asynccontextmanager
    async def turn(self) -> AsyncIterator[None]:
        await self._enter()
        try:
            yield
        finally:
            self._slots.release()

    async def _enter(self) -> None:
        try:
            self._slots.acquire_nowait()
            return
        except anyio.WouldBlock:
            pass
        if self._waiting >= self._max_waiting:
            raise Busy

        self._waiting += 1
        try:
            with anyio.fail_after(self._seconds):
                await self._slots.acquire()
        except TimeoutError as error:
            raise Busy from error
        finally:
            self._waiting -= 1


class SqlThreads:
    """Chạy việc đọc Postgres ở luồng riêng, tối đa `running` luồng thật sự đang chạy.

    Lượt gọi hết giờ hoặc bị hủy thì trả chỗ trong Gate ngay, còn luồng SQL vẫn chạy nốt. Limiter của anyio
    cũng nhả ngay lúc đó, nên chỗ ở đây chỉ được trả khi luồng xong: Postgres không bao giờ bị quá số kết nối.
    """

    def __init__(self, running: int = MAX_RUNNING) -> None:
        self._slots = anyio.Semaphore(running)

    async def run(self, work: Callable[[], Value]) -> Value:
        loop, claim = asyncio.get_running_loop(), threading.Lock()

        def in_thread() -> Value | None:
            # Bị hủy trước khi luồng kịp bắt đầu: phía dưới đã trả chỗ, không chạy nữa
            if not claim.acquire(blocking=False):
                return None
            try:
                return work()
            finally:
                # Server có thể đã tắt trong lúc luồng chạy nốt
                with suppress(RuntimeError):
                    loop.call_soon_threadsafe(self._slots.release)

        await self._slots.acquire()
        try:
            return await anyio.to_thread.run_sync(in_thread, abandon_on_cancel=True)
        finally:
            if claim.acquire(blocking=False):
                self._slots.release()
