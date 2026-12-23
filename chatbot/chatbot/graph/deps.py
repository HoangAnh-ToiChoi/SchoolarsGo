from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass

from chatbot.retrieval.warmer import Warmer
from chatbot.schemas.chat import ChatRequest, Doc, NumberedDoc, Understanding
from chatbot.telemetry.metrics import TurnMetrics


@dataclass(frozen=True)
class Deps:
    """Phần việc thật của từng node. Mock và live cùng giao diện, chatbot/factory.py chọn theo mode."""

    model: str
    understand: Callable[[ChatRequest], Awaitable[Understanding]]
    search_sql: Callable[[Understanding], Awaitable[list[Doc]]]
    # RAG nhận cả request: truy bằng câu gốc lẫn rewrittenVi, queryEn (thiết kế mục 3)
    search_rag: Callable[[ChatRequest, Understanding], Awaitable[list[Doc]]]
    rerank: Callable[[Understanding, list[Doc]], Awaitable[list[Doc]]]
    complete: Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]
    # Ghi số đo cuối lượt (turn_metrics). Bản mock không ghi
    record_turn: Callable[[ChatRequest, TurnMetrics], Awaitable[None]] | None = None
    # Giữ ấm model encode. None: bản mock, eval, hoặc WARM_INTERVAL_SECONDS=0
    warmer: Warmer | None = None
    # Kho tra cứu có dùng được không, cho /health. None: bản mock, luôn sẵn sàng
    is_ready: Callable[[], Awaitable[bool]] | None = None
