"""Ollama qua API gốc /api/chat: đặt được num_ctx và trả số token, thời gian prefill phía server (spike T9).

API chuẩn OpenAI (llm/client.py) không đặt được num_ctx:
service Ollama đặt OLLAMA_CONTEXT_LENGTH cùng giá trị.
"""

import json
from collections.abc import AsyncIterator

import httpx

from chatbot.llm.client import TEMPERATURE, TIMEOUT_SECONDS, Message
from chatbot.telemetry.metrics import record_usage_missing

# Thiết kế mục 8 + prompt T9: ngữ cảnh 4096 token, câu trả lời khoảng 300 token
NUM_CTX = 4096
NUM_PREDICT = 300
KEEP_ALIVE = "10m"


def native_base_url(llm_base_url: str) -> str:
    # LLM_BASE_URL trỏ tới API chuẩn OpenAI (…/v1); API gốc của Ollama nằm ở gốc cùng host
    return llm_base_url.rstrip("/").removesuffix("/v1")


def chat_body(model: str, messages: list[Message], num_ctx: int, num_predict: int) -> dict:
    options = {"num_ctx": num_ctx, "num_predict": num_predict, "temperature": TEMPERATURE}
    return {
        "model": model,
        "messages": messages,
        "stream": True,
        "options": options,
        "keep_alive": KEEP_ALIVE,
    }


class OllamaChat:
    def __init__(
        self,
        base_url: str,
        model: str,
        num_ctx: int = NUM_CTX,
        num_predict: int = NUM_PREDICT,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.name = model
        self._num_ctx = num_ctx
        self._num_predict = num_predict
        self._client = httpx.AsyncClient(
            base_url=native_base_url(base_url), timeout=TIMEOUT_SECONDS, transport=transport
        )

    async def chunks(self, messages: list[Message]) -> AsyncIterator[dict]:
        """Từng dòng JSON Ollama stream về; dòng cuối có `done: true` kèm số đo (đơn vị nano giây)."""
        body = chat_body(self.name, messages, self._num_ctx, self._num_predict)
        async with self._client.stream("POST", "/api/chat", json=body) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if line.strip():
                    yield json.loads(line)

    async def stream(self, messages: list[Message]) -> AsyncIterator[str]:
        async for chunk in self.chunks(messages):
            if text := chunk.get("message", {}).get("content"):
                yield text
        # Số token nằm ở dòng cuối của chunks() (spike tự đọc), không ghi vào số đo của lượt chat: chạy trong
        # một lượt thì token của lượt đó là "chưa đo được", không phải tổng thiếu lần gọi này
        record_usage_missing()

    async def unload(self) -> None:
        # keep_alive 0: gỡ model khỏi RAM để model sau đo lại từ đầu
        response = await self._client.post("/api/generate", json={"model": self.name, "keep_alive": 0})
        response.raise_for_status()

    async def info(self) -> dict:
        """Digest (từ /api/tags) và dung lượng đang nạp, độ dài ngữ cảnh (từ /api/ps) của model này."""
        tags = (await self._client.get("/api/tags")).json().get("models", [])
        loaded = (await self._client.get("/api/ps")).json().get("models", [])
        tag = next((m for m in tags if m.get("name") == self.name), {})
        running = next((m for m in loaded if m.get("name") == self.name), {})
        return {
            "model": self.name,
            "digest": tag.get("digest"),
            "sizeBytes": tag.get("size"),
            "loadedBytes": running.get("size"),
            "loadedVramBytes": running.get("size_vram"),
            "contextLength": running.get("context_length"),
        }
