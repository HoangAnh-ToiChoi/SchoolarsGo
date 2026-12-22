"""Gọi Groq gói free trong eval: giãn nhịp theo token / phút, dừng rõ ràng khi hết lượt gọi trong ngày.

Hết hạn mức là giới hạn của gói chứ không phải chất lượng chatbot, nên ném QuotaExhausted để câu đó được chạy
lại sau thay vì ghi thành một câu trả lời hỏng.
"""

import asyncio
from collections.abc import AsyncIterator

import httpx

from chatbot.llm.client import LlmBlocked, LlmLimited, Message, OpenAICompatibleChat

# Một câu (prompt + trả lời) thường dưới mức này; còn ít hơn thì chờ hồi để không dính 429 giữa câu
TOKENS_PER_CALL = 5000
DEFAULT_RETRY_S = 900.0


class QuotaExhausted(Exception):
    def __init__(self, retry_after: float) -> None:
        super().__init__(f"hết hạn mức Groq, thử lại sau {retry_after:.0f} s")
        self.retry_after = retry_after


class SpendBlocked(Exception):
    """Chạm trần chi tiêu. Không phải QuotaExhausted: chờ rồi gọi lại chỉ nhận đúng lỗi này."""


def quota_error(exc: LlmLimited) -> Exception:
    return SpendBlocked(str(exc)) if isinstance(exc, LlmBlocked) else QuotaExhausted(exc.retry_after)


def pace_seconds(headers: dict, need: int = TOKENS_PER_CALL) -> float:
    limit = int(headers.get("x-ratelimit-limit-tokens") or 0)
    remaining = int(headers.get("x-ratelimit-remaining-tokens") or 0)
    if not limit or remaining >= need:
        return 0.0
    return (min(need, limit) - remaining) / limit * 60


class PacedChat:
    def __init__(self, chat: OpenAICompatibleChat, reserve_requests: int = 0) -> None:
        self.name = chat.name
        self._chat = chat
        self._reserve = reserve_requests
        self._headers: dict = {}
        chat._client.event_hooks["response"].append(self._remember)

    async def _remember(self, response: httpx.Response) -> None:
        self._headers = dict(response.headers)

    async def _before_call(self) -> None:
        # Chừa vài lượt trong ngày cho người đang dùng chatbot (cùng tài khoản Groq)
        remaining = self._headers.get("x-ratelimit-remaining-requests")
        if self._reserve and remaining is not None and int(remaining) <= self._reserve:
            self._headers = {}
            raise QuotaExhausted(DEFAULT_RETRY_S)
        await asyncio.sleep(pace_seconds(self._headers))

    async def ready(self) -> None:
        """Giãn nhịp trước khi bấm giờ, để thời gian chờ hạn mức không lẫn vào độ trễ."""
        await self._before_call()

    async def complete_json(self, messages: list[Message], schema: dict) -> dict:
        try:
            return await self._chat.complete_json(messages, schema)
        except LlmLimited as exc:
            raise quota_error(exc) from exc

    async def stream(self, messages: list[Message]) -> AsyncIterator[str]:
        try:
            async for token in self._chat.stream(messages):
                yield token
        except LlmLimited as exc:
            raise quota_error(exc) from exc
