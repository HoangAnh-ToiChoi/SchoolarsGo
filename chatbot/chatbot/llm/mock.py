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
