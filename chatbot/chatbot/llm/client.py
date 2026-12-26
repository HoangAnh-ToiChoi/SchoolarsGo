"""LLM gọi qua API chuẩn OpenAI tại LLM_BASE_URL: Ollama trên laptop hoặc Groq (cổng chuyển model)."""

import asyncio
import json
import math
from collections.abc import AsyncIterator
from typing import Protocol

import httpx

from chatbot.telemetry.metrics import record_rate_limited, record_usage, record_usage_missing

Message = dict[str, str]
# Bài báo Caraman (Phụ lục A): temperature > 0,3 làm giảm điểm
TEMPERATURE = 0.3
TIMEOUT_SECONDS = 60.0
RATE_LIMIT_RETRIES = 2
# Tổng thời gian chờ hạn mức của một lần gọi. Dài hơn (hết lượt ngày: retry-after hàng phút) thì báo ngay
RATE_LIMIT_MAX_WAIT_S = 10.0
# Các model này có lúc dùng hết max_completion_tokens cho phần suy nghĩ rồi dừng, không viết chữ nào (câu dev
# v003): gọi lại một lần với mức suy nghĩ thấp nhất
THINKING_MODELS = ("openai/gpt-oss",)
# https://console.groq.com/docs/spend-limits
# Groq trả một trong hai mã khi chạm trần chi tiêu: mã sau gặp thật ngày 24/12/2026
SPEND_BLOCKED_CODES = ("blocked_api_access", "spend_limit_reached")


class LlmLimited(Exception):
    """LLM từ chối vì hạn mức và chờ thêm không đáng. Không phải lỗi mạng: không được về phân loại từ khóa."""

    def __init__(self, retry_after: float) -> None:
        super().__init__(f"hết hạn mức LLM, thử lại sau {retry_after:.0f} s")
        self.retry_after = retry_after


class LlmBlocked(LlmLimited):
    """Chạm trần chi tiêu: Groq chặn cả tổ chức tới đầu tháng sau hoặc tới khi nâng trần."""

    def __init__(self) -> None:
        Exception.__init__(self, "Groq chặn vì chạm trần chi tiêu")
        self.retry_after = math.inf


async def raise_if_blocked(response: httpx.Response) -> None:
    """Trần chi tiêu trả 400 kèm mã, giống lỗi cú pháp ở status: phải đọc nội dung mới phân biệt được."""
    if response.status_code != 400:
        return
    await response.aread()
    try:
        code = response.json()["error"]["code"]
    except (ValueError, KeyError, TypeError):
        return
    if code in SPEND_BLOCKED_CODES:
        raise LlmBlocked()


class ChatModel(Protocol):
    name: str

    def stream(self, messages: list[Message]) -> AsyncIterator[str]: ...


def parse_stream_line(line: str) -> str | None:
    """Một dòng SSE của /chat/completions → đoạn chữ, hoặc None nếu không có chữ."""
    if not line.startswith("data: ") or line == "data: [DONE]":
        return None
    choices = json.loads(line[len("data: ") :]).get("choices") or [{}]
    return choices[0].get("delta", {}).get("content") or None


def parse_usage_line(line: str) -> dict | None:
    """Chunk cuối khi bật stream_options.include_usage: số token vào / ra của cả lượt."""
    if not line.startswith("data: {"):
        return None
    return json.loads(line[len("data: ") :]).get("usage")


class OpenAICompatibleChat:
    def __init__(
        self,
        base_url: str,
        model: str,
        api_key: str = "",
        transport: httpx.AsyncBaseTransport | None = None,
        timeout: float = TIMEOUT_SECONDS,
        json_mode: str = "json_schema",
        options: dict | None = None,
    ) -> None:
        self.name = model
        self._model = model
        self._json_mode = json_mode
        self._options = options or {}
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
        self._client = httpx.AsyncClient(
            base_url=base_url.rstrip("/"), headers=headers, timeout=timeout, transport=transport
        )

    async def _wait_if_rate_limited(self, response: httpx.Response, attempt: int, waited: float) -> float:
        """Số giây đã chờ (0 = không bị giới hạn). Hạn mức theo phút thì chờ ngắn rồi gọi lại."""
        if response.status_code != 429:
            return 0.0
        record_rate_limited()
        # Tối thiểu 0,5 s: "retry-after: 0" vẫn là bị giới hạn
        retry_after = max(float(response.headers.get("retry-after") or 2), 0.5)
        if attempt >= RATE_LIMIT_RETRIES or waited + retry_after > RATE_LIMIT_MAX_WAIT_S:
            raise LlmLimited(retry_after)
        await asyncio.sleep(retry_after)
        return retry_after

    async def stream(self, messages: list[Message]) -> AsyncIterator[str]:
        visible = False
        async for token in self._stream_once(messages, {}):
            visible = visible or bool(token.strip())
            yield token
        if not visible and self._model.startswith(THINKING_MODELS):
            async for token in self._stream_once(messages, {"reasoning_effort": "low"}):
                yield token

    async def _stream_once(self, messages: list[Message], extra: dict) -> AsyncIterator[str]:
        body = {
            "model": self._model,
            "messages": messages,
            "stream": True,
            "temperature": TEMPERATURE,
            "stream_options": {"include_usage": True},
            **self._options,
            **extra,
        }
        waited = 0.0
        for attempt in range(RATE_LIMIT_RETRIES + 1):
            async with self._client.stream("POST", "/chat/completions", json=body) as response:
                if pause := await self._wait_if_rate_limited(response, attempt, waited):
                    waited += pause
                    continue
                await raise_if_blocked(response)
                response.raise_for_status()
                has_usage = False
                async for line in response.aiter_lines():
                    if (token := parse_stream_line(line)) is not None:
                        yield token
                    elif usage := parse_usage_line(line):
                        has_usage = True
                        record_usage(usage)
                if not has_usage:
                    # Server không hỗ trợ stream_options: lần gọi này xong mà không biết tốn bao nhiêu token
                    record_usage_missing()
                return

    def response_format(self, schema: dict) -> dict:
        if self._json_mode == "json_object":
            return {"type": "json_object"}
        return {"type": "json_schema", "json_schema": {"name": "result", "schema": schema, "strict": True}}

    async def complete_json(self, messages: list[Message], schema: dict) -> dict:
        """Một lần gọi không stream, trả object JSON. JSON hỏng → ValueError, lỗi mạng → httpx.HTTPError."""
        body = {
            "model": self._model,
            "messages": messages,
            "stream": False,
            "temperature": TEMPERATURE,
            "response_format": self.response_format(schema),
            **self._options,
        }
        waited, has_usage = 0.0, False
        try:
            for attempt in range(RATE_LIMIT_RETRIES + 1):
                response = await self._client.post("/chat/completions", json=body)
                pause = await self._wait_if_rate_limited(response, attempt, waited)
                if not pause:
                    break
                waited += pause
            await raise_if_blocked(response)
            response.raise_for_status()
            payload = response.json()
            has_usage = bool(payload.get("usage"))
            record_usage(payload.get("usage"))
        finally:
            if not has_usage:
                # Không trả usage, hoặc hỏng sau khi đã gửi (quá giờ, mã lỗi): model có thể đã chạy mà không
                # biết tốn bao nhiêu token. Bước understand gặp lỗi này vẫn đi tiếp bằng phân loại từ khóa
                record_usage_missing()
        content = payload["choices"][0]["message"]["content"]
        data = json.loads(content)
        if not isinstance(data, dict):
            raise ValueError("LLM không trả object JSON")
        return data
