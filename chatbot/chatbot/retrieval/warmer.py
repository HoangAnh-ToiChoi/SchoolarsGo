"""Giữ bge-m3 trong RAM khi đang có người dùng: máy 8 GB đẩy model ra swap sau vài phút rảnh.

Hai lúc làm ấm: định kỳ trong một khoảng sau lượt chat gần nhất, và khi Express báo có người mở trang chat.
Lượt làm ấm chỉ là encode một câu ngắn. Có lượt chat thật thì bỏ, đang làm ấm thì không chạy chồng.
"""

import asyncio
import logging
import time
from collections.abc import Callable
from typing import Any

logger = logging.getLogger("scholarsgo.chatbot")
WARM_TEXT = "học bổng"


class Warmer:
    def __init__(
        self,
        encode: Callable[[list[str]], Any],
        interval: float,
        window: float,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._encode = encode
        self.interval, self.window = interval, window
        self._clock = clock
        self._last_chat: float | None = None
        self._last_warm: float | None = None
        self._task: asyncio.Task | None = None
        self.is_busy: Callable[[], bool] = lambda: False

    def note_chat(self) -> None:
        self._last_chat = self._clock()

    def _in_window(self) -> bool:
        return self._last_chat is not None and self._clock() - self._last_chat <= self.window

    def _too_soon(self) -> bool:
        return self._last_warm is not None and self._clock() - self._last_warm < self.interval

    def request(self) -> bool:
        """Làm ấm ở nền, trả về ngay. False: bỏ qua vì có chat, đang làm ấm, hoặc vừa làm ấm xong."""
        if self.is_busy() or self._too_soon() or (self._task and not self._task.done()):
            return False
        self._last_warm = self._clock()
        self._task = asyncio.create_task(self._warm())
        return True

    async def _warm(self) -> None:
        start = time.perf_counter()
        try:
            await asyncio.to_thread(self._encode, [WARM_TEXT])
        except Exception as exc:
            # Làm ấm hỏng không được kéo theo chatbot: lượt chat sau vẫn tự encode như thường
            logger.warning("warm failed: %s", type(exc).__name__)
            return
        logger.info("warm %.0f ms", (time.perf_counter() - start) * 1000)

    async def run(self) -> None:
        # Vừa bật thì trọng số chưa nằm trong RAM, lượt encode đầu từng mất 37 s: làm trước cho người dùng
        self.request()
        while True:
            # Ngủ lệch nhịp một chút so với interval để lần sau không bị tính là quá sớm
            await asyncio.sleep(self.interval + 0.1)
            if self._in_window():
                self.request()
