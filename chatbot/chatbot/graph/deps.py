from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass

from chatbot.schemas.chat import ChatRequest, Doc, NumberedDoc, Understanding


@dataclass(frozen=True)
class Deps:
    """Phần việc thật của từng node. Mock và live cùng giao diện, chatbot/factory.py chọn theo mode."""

    model: str
    understand: Callable[[ChatRequest], Awaitable[Understanding]]
    search_sql: Callable[[Understanding], Awaitable[list[Doc]]]
    search_rag: Callable[[Understanding], Awaitable[list[Doc]]]
    rerank: Callable[[Understanding, list[Doc]], Awaitable[list[Doc]]]
    complete: Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]
