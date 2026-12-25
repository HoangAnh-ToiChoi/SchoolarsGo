"""Số đo một lượt chat (độ trễ từng node, token, số lần gọi tool), giữ trong contextvar của lượt đó.

Server mở lượt bằng start_turn(); các wrapper ở đây và llm/client.py ghi vào lượt hiện tại. Ngoài lượt
(CLI, test) thì không ghi gì. Hàng đợi chỉ cho 1 lượt chạy cùng lúc nhưng contextvar vẫn tách đúng từng lượt.
"""

import time
from collections.abc import AsyncIterator, Awaitable, Callable
from contextvars import ContextVar
from dataclasses import dataclass, field
from typing import Any, Literal

HEAD_CHARS = 120
# Ai viết câu trả lời: model, code (danh sách viết thẳng từ dữ liệu) hay câu soạn sẵn (chào, từ chối)
AnswerBy = Literal["llm", "code", "canned"]


@dataclass
class TurnMetrics:
    started: float = field(default_factory=time.perf_counter)
    latency_ms: dict[str, float] = field(default_factory=dict)
    # Từ lúc nhận lượt tới lúc tới lượt chạy (chờ hàng đợi). Để riêng: dòng turn_metrics chỉ ghi latency_ms,
    # số này chỉ đi trong sự kiện `metrics` cho trang chat
    queue_ms: float | None = None
    intent: str | None = None
    tokens_in: int = 0
    tokens_out: int = 0
    # False: API chưa trả usage ở lần gọi nào trong lượt, số token là "chưa đo được" chứ không phải 0
    usage_reported: bool = False
    # Có lần gọi model không trả đủ usage: tokens_in / tokens_out chỉ là một phần của lượt
    usage_missing: bool = False
    tool_calls: int = 0
    # Tên lớp lỗi khi lượt hỏng giữa chừng (không chứa nội dung câu hỏi); None = lượt xong bình thường
    error_code: str | None = None
    # Số lần LLM trả 429 trong lượt (Groq gói free giới hạn token / phút)
    rate_limited: int = 0
    sources: int = 0
    # Số tài liệu mỗi bước trả về (sql, rag, rerank), cộng dồn nếu bước chạy nhiều lần; context là số đoạn
    # đưa cho bước viết câu trả lời
    found: dict[str, int] = field(default_factory=dict)
    answer_by: AnswerBy | None = None
    # Số ngày trong câu trả lời không có ở nguồn được trích
    wrong_days: int = 0
    # Đoạn đầu câu trả lời, chỉ giữ trong RAM để phân loại kết quả (outcome.py), không ghi xuống DB
    answer_head: str = ""

    def elapsed_ms(self, since: float | None = None) -> float:
        return round((time.perf_counter() - (since or self.started)) * 1000, 1)

    @property
    def has_all_usage(self) -> bool:
        """Mọi lần gọi model trong lượt đều trả usage: tổng token mới là số đo của cả lượt."""
        return self.usage_reported and not self.usage_missing

    def observe(self, item: dict[str, Any]) -> None:
        """Đọc sự kiện SSE: chữ đầu tiên → firstToken, sources → số nguồn, done → intent."""
        if self.queue_ms is None and item["event"] != "queue":
            # Sự kiện đầu tiên không phải "queue" là lúc tới lượt chạy: tới đây là hết chờ hàng đợi
            self.queue_ms = self.elapsed_ms()
        if item["event"] == "token":
            self.latency_ms.setdefault("firstToken", self.elapsed_ms())
            if len(self.answer_head) < HEAD_CHARS:
                self.answer_head = (self.answer_head + item["data"])[:HEAD_CHARS]
        elif item["event"] == "sources":
            self.sources = len(item["data"])
        elif item["event"] == "done":
            self.intent = item["data"].get("intent")

    def finish(self) -> None:
        self.latency_ms["total"] = self.elapsed_ms()


_CURRENT: ContextVar[TurnMetrics | None] = ContextVar("turn_metrics", default=None)


def start_turn() -> TurnMetrics:
    metrics = TurnMetrics()
    _CURRENT.set(metrics)
    return metrics


def current() -> TurnMetrics | None:
    return _CURRENT.get()


def record_usage(usage: dict | None) -> None:
    metrics = current()
    if metrics and usage:
        metrics.usage_reported = True
        metrics.tokens_in += usage.get("prompt_tokens") or 0
        metrics.tokens_out += usage.get("completion_tokens") or 0
        if None in (usage.get("prompt_tokens"), usage.get("completion_tokens")):
            metrics.usage_missing = True


def record_usage_missing() -> None:
    """Một lần gọi model không cho biết số token (API không trả usage, hoặc hỏng sau khi đã gửi)."""
    metrics = current()
    if metrics:
        metrics.usage_missing = True


def record_answer_by(writer: AnswerBy) -> None:
    metrics = current()
    if metrics:
        metrics.answer_by = writer


def record_found(name: str, count: int) -> None:
    metrics = current()
    if metrics:
        metrics.found[name] = metrics.found.get(name, 0) + count


def record_rate_limited() -> None:
    metrics = current()
    if metrics:
        metrics.rate_limited += 1


def record_wrong_days(count: int) -> None:
    metrics = current()
    if metrics:
        metrics.wrong_days = count


def _add_latency(name: str, start: float, tool: bool) -> None:
    metrics = current()
    if metrics:
        # sql / rag có thể gọi nhiều lần trong một lượt: cộng dồn
        metrics.latency_ms[name] = round(metrics.latency_ms.get(name, 0) + metrics.elapsed_ms(start), 1)
        metrics.tool_calls += 1 if tool else 0


def timed(name: str, fn: Callable[..., Awaitable[Any]], tool: bool = False) -> Callable[..., Awaitable[Any]]:
    async def wrapped(*args: Any) -> Any:
        start = time.perf_counter()
        try:
            result = await fn(*args)
        finally:
            _add_latency(name, start, tool)
        if isinstance(result, list):
            record_found(name, len(result))
        return result

    return wrapped


def timed_stream(name: str, fn: Callable[..., AsyncIterator[str]]) -> Callable[..., AsyncIterator[str]]:
    async def wrapped(*args: Any) -> AsyncIterator[str]:
        start = time.perf_counter()
        try:
            async for token in fn(*args):
                yield token
        finally:
            _add_latency(name, start, tool=False)

    return wrapped
