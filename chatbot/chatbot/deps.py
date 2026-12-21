from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass
from typing import Any, Literal

from pydantic import Field

from chatbot.schemas import ChatRequest, ContractModel, Intent

DocKind = Literal["scholarship", "handbook", "programPage"]


class Understanding(ContractModel):
    # Kết quả một lần gọi LLM ở bước understand (thiết kế mục 3)
    rewrittenVi: str
    queryEn: str
    intent: Intent
    filters: dict[str, Any] = Field(default_factory=dict)


class Doc(ContractModel):
    id: str
    title: str
    url: str
    updatedAt: str | None = None
    kind: DocKind
    text: str


class NumberedDoc(Doc):
    n: int


@dataclass(frozen=True)
class Deps:
    """Phần việc thật của từng node. Mock (chatbot/mock.py) và live (Đợt B) cùng giao diện này."""

    model: str
    understand: Callable[[ChatRequest], Awaitable[Understanding]]
    search_sql: Callable[[Understanding], Awaitable[list[Doc]]]
    search_rag: Callable[[Understanding], Awaitable[list[Doc]]]
    rerank: Callable[[Understanding, list[Doc]], Awaitable[list[Doc]]]
    complete: Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]
