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
        json_mode: str = "json_schema",
    ) -> None:
        self.name = model
        self._model = model
        self._json_mode = json_mode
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
        }
        response = await self._client.post("/chat/completions", json=body)
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        data = json.loads(content)
        if not isinstance(data, dict):
            raise ValueError("LLM không trả object JSON")
        return data
