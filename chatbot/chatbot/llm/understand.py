"""Bước understand live: 1 lần gọi LLM ra JSON; hỏng thì thử lại 1 lần rồi về phân loại từ khóa (bản mock).

Hết hạn mức (LlmLimited) không về từ khóa mà ném ra ngoài, để Express chuyển chế độ cơ bản.
"""

import logging
import re
from collections.abc import Awaitable, Callable
from datetime import date
from typing import Protocol

import httpx
from pydantic import ValidationError

from chatbot.data.open_filter import vn_today
from chatbot.llm.client import Message
from chatbot.llm.understand_prompt import UNDERSTAND_SCHEMA, understand_messages
from chatbot.retrieval.name_match import plain
from chatbot.schemas.chat import ChatRequest, Intent, Understanding

logger = logging.getLogger("scholarsgo.chatbot")
# Nhắc tới những chữ này thì không từ chối: model nhỏ hay cho câu về IELTS, lừa đảo học bổng là ngoài phạm vi.
# So trên chữ bỏ dấu, vì nhiều người gõ không dấu
IN_DOMAIN = re.compile(
    r"\b(hoc bong|hb|scholarships?|fellowships?|du hoc|study abroad|ielts|toefl|gpa|thu gioi thieu"
    r"|thu dong luc|bai luan ca nhan|motivation letter|personal statement|recommendation letter)\b"
)
ATTEMPTS = 2

Understand = Callable[[ChatRequest], Awaitable[Understanding]]


class JsonChat(Protocol):
    async def complete_json(self, messages: list[Message], schema: dict) -> dict: ...


def known_scholarship_ids(request: ChatRequest) -> set[str]:
    cited = {source.scholarshipId for turn in request.history for source in turn.sources}
    return {request.scholarshipId, *cited} - {None}


def to_understanding(data: dict, request: ChatRequest) -> Understanding:
    understanding = Understanding.model_validate(data)
    filters = understanding.filters
    # LLM chỉ biết id học bổng đang xem và id nguồn các lượt trước: id khác là bịa (hoặc bị chèn lệnh) → bỏ
    if filters.scholarshipId not in known_scholarship_ids(request):
        filters = filters.model_copy(update={"scholarshipId": None})
    return understanding.model_copy(
        update={
            "rewrittenVi": understanding.rewrittenVi.strip() or request.message,
            "queryEn": understanding.queryEn.strip() or request.message,
            "filters": filters,
            "intent": _intent(understanding, request),
        }
    )


def _intent(understanding: Understanding, request: ChatRequest) -> Intent:
    text = plain(f"{request.message}\n{understanding.rewrittenVi}")
    if understanding.intent == "outOfScope" and IN_DOMAIN.search(text):
        return "rag"
    return understanding.intent


def make_understand(chat: JsonChat, fallback: Understand, today: Callable[[], date] = vn_today) -> Understand:
    async def understand(request: ChatRequest) -> Understanding:
        messages = understand_messages(request, today())
        for _ in range(ATTEMPTS):
            try:
                return to_understanding(await chat.complete_json(messages, UNDERSTAND_SCHEMA), request)
            except (ValueError, ValidationError) as exc:
                # JSON hỏng / thiếu trường: model nhỏ hay lệch một lần, gọi lại thường được
                logger.warning("understand: JSON không hợp lệ (%s)", type(exc).__name__)
            except httpx.HTTPError as exc:
                # Lỗi mạng / server: thử lại chỉ thêm chờ, về luôn bản từ khóa
                logger.warning("understand: lỗi gọi LLM (%s)", type(exc).__name__)
                break
        understanding = await fallback(request)
        if understanding.intent == "outOfScope":
            # LLM lỗi thì không đủ căn cứ để từ chối câu hỏi: cứ đi tìm, không thấy thì câu trả lời sẽ nói rõ
            return understanding.model_copy(update={"intent": "rag"})
        return understanding

    return understand
