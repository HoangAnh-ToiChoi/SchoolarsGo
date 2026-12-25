"""Trần của một lượt gọi (spec 4.5), áp cho cả stdio lẫn HTTP."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import anyio

CALL_SECONDS = 10
CONNECT_SECONDS = 3
SQL_SECONDS = 3
RANK_SECONDS = 5
MAX_RUNNING = 4
MAX_WAITING = 20
WAIT_SECONDS = 5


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
