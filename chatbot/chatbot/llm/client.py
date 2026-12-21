"""LLM gọi qua API chuẩn OpenAI tại LLM_BASE_URL: Ollama trên laptop hoặc Groq (cổng chuyển model)."""

import json
from collections.abc import AsyncIterator
from typing import Protocol

import httpx

Message = dict[str, str]
# Bài báo Caraman (Phụ lục A): temperature > 0,3 làm giảm điểm
TEMPERATURE = 0.3
TIMEOUT_SECONDS = 60.0


class ChatModel(Protocol):
    name: str

    def stream(self, messages: list[Message]) -> AsyncIterator[str]: ...


def parse_stream_line(line: str) -> str | None:
    """Một dòng SSE của /chat/completions → đoạn chữ, hoặc None nếu không có chữ."""
    if not line.startswith("data: ") or line == "data: [DONE]":
        return None
    choices = json.loads(line[len("data: ") :]).get("choices") or [{}]
    return choices[0].get("delta", {}).get("content") or None


class OpenAICompatibleChat:
    def __init__(
        self,
        base_url: str,
        model: str,
        api_key: str = "",
        transport: httpx.AsyncBaseTransport | None = None,
        timeout: float = TIMEOUT_SECONDS,
    ) -> None:
        self.name = model
        self._model = model
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
        self._client = httpx.AsyncClient(
            base_url=base_url.rstrip("/"), headers=headers, timeout=timeout, transport=transport
        )

    async def stream(self, messages: list[Message]) -> AsyncIterator[str]:
        body = {"model": self._model, "messages": messages, "stream": True, "temperature": TEMPERATURE}
        async with self._client.stream("POST", "/chat/completions", json=body) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if (token := parse_stream_line(line)) is not None:
                    yield token
