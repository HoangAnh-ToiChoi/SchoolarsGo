import re
from collections.abc import AsyncIterator

from chatbot.llm.client import Message

SOURCE_TAG = re.compile(r'<source n="(\d+)"')


class MockChat:
    """Không gọi model: trả câu mẫu đếm số thẻ <source> trong prompt, để test đi đúng đường prompt thật."""

    name = "mock"

    async def stream(self, messages: list[Message]) -> AsyncIterator[str]:
        numbers = SOURCE_TAG.findall(messages[-1]["content"])
        citations = " ".join(f"[{n}]" for n in sorted(set(numbers), key=int))
        words = f"Đây là câu trả lời mẫu dựa trên {len(numbers)} đoạn tài liệu {citations}.".split(" ")
        for word in words[:-1]:
            yield word + " "
        yield words[-1]


class MockOllamaChat(MockChat):
    """Cùng giao diện OllamaChat (dòng JSON + số đo cuối) để test spike không cần Ollama."""

    def __init__(self, name: str = "mock") -> None:
        self.name = name

    async def chunks(self, messages: list[Message]) -> AsyncIterator[dict]:
        count = 0
        async for word in self.stream(messages):
            count += 1
            yield {"message": {"role": "assistant", "content": word}, "done": False}
        prompt_tokens = sum(len(message["content"]) for message in messages) // 4
        yield {
            "done": True,
            "prompt_eval_count": prompt_tokens,
            "prompt_eval_duration": 1_000_000,
            "eval_count": count,
            "eval_duration": count * 1_000_000,
            "load_duration": 0,
        }

    async def unload(self) -> None:
        return None

    async def info(self) -> dict:
        return {"model": self.name, "digest": "mock", "contextLength": 4096}
