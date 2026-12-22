"""LLM gọi qua API chuẩn OpenAI tại LLM_BASE_URL: Ollama trên laptop hoặc Groq (cổng chuyển model)."""

import asyncio
import json
from collections.abc import AsyncIterator
from typing import Protocol

import httpx

from chatbot.telemetry.metrics import record_rate_limited, record_usage

Message = dict[str, str]
# Bài báo Caraman (Phụ lục A): temperature > 0,3 làm giảm điểm
TEMPERATURE = 0.3
TIMEOUT_SECONDS = 60.0
RATE_LIMIT_RETRIES = 2
RATE_LIMIT_MAX_WAIT_S = 20.0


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

    async def _wait_if_rate_limited(self, response: httpx.Response, attempt: int) -> bool:
        """Groq gói free giới hạn token / phút: 429 trước chữ đầu thì chờ theo retry-after rồi gọi lại."""
        if response.status_code != 429:
            return False
        record_rate_limited()
        if attempt >= RATE_LIMIT_RETRIES:
            return False
        await asyncio.sleep(min(float(response.headers.get("retry-after") or 2), RATE_LIMIT_MAX_WAIT_S))
        return True

    async def stream(self, messages: list[Message]) -> AsyncIterator[str]:
        body = {
            "model": self._model,
            "messages": messages,
            "stream": True,
            "temperature": TEMPERATURE,
            "stream_options": {"include_usage": True},
            **self._options,
        }
        for attempt in range(RATE_LIMIT_RETRIES + 1):
            async with self._client.stream("POST", "/chat/completions", json=body) as response:
                if await self._wait_if_rate_limited(response, attempt):
                    continue
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if (token := parse_stream_line(line)) is not None:
                        yield token
                    else:
                        record_usage(parse_usage_line(line))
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
        for attempt in range(RATE_LIMIT_RETRIES + 1):
            response = await self._client.post("/chat/completions", json=body)
            if not await self._wait_if_rate_limited(response, attempt):
                break
        response.raise_for_status()
        payload = response.json()
        record_usage(payload.get("usage"))
        content = payload["choices"][0]["message"]["content"]
        data = json.loads(content)
        if not isinstance(data, dict):
            raise ValueError("LLM không trả object JSON")
        return data
