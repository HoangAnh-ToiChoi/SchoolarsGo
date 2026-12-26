"""Bước understand live: 1 lần gọi LLM ra JSON; hỏng thì thử lại 1 lần rồi về phân loại từ khóa (bản mock).

Hết hạn mức (LlmLimited) không về từ khóa mà ném ra ngoài, để Express chuyển chế độ cơ bản.
"""

import logging
import re
from calendar import monthrange
from collections.abc import Awaitable, Callable
from datetime import date, timedelta
from typing import Protocol

import httpx
from pydantic import ValidationError

from chatbot.data.open_filter import vn_today
from chatbot.llm.client import Message
from chatbot.llm.understand_prompt import UNDERSTAND_SCHEMA, understand_messages
from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.name_words import GENERIC
from chatbot.retrieval.question_kind import FILLER, asks_list
from chatbot.schemas.chat import ChatRequest, Filters, Intent, Understanding

logger = logging.getLogger("scholarsgo.chatbot")
# Nhắc tới những chữ này thì không từ chối: model nhỏ hay cho câu về IELTS, lừa đảo học bổng là ngoài phạm vi.
# So trên chữ bỏ dấu, vì nhiều người gõ không dấu
IN_DOMAIN = re.compile(
    r"\b(hoc bong|hb|scholarships?|fellowships?|du hoc|study abroad|ielts|toefl|gpa|thu gioi thieu"
    r"|thu dong luc|bai luan ca nhan|motivation letter|personal statement|recommendation letter)\b"
)
# Các chữ viết hoa liền nhau, chữ nối được đứng ở giữa: "University of Loremia Merit Award"
NAME = re.compile(r"\b[A-Z]\w*(?:[ -](?:(?:of|the|and|for|in) )?[A-Z0-9]\w*)*")
# "Sau tháng 3/2027", "sau tháng 3 năm 2027", không kèm ngày
AFTER_MONTH = re.compile(r"\bsau thang (1[0-2]|0?[1-9])(?:(?: nam |[/-])(20\d\d))?(?![\d/-])")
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
            "rewrittenVi": with_carried_name(understanding, request),
            "queryEn": understanding.queryEn.strip() or request.message,
            "filters": from_month_start(filters, f"{request.message}\n{understanding.rewrittenVi}"),
            "intent": _intent(understanding, request),
            "previous": said_names(request),
        }
    )


def said_names(request: ChatRequest) -> str:
    """Chữ viết hoa trong câu người dùng hỏi ở lượt ngay trước, như "Zenta Research Grant".

    Lượt testV2 có câu nối tiếp bị viết lại thành câu hỏi kiến thức chung, cả bản Việt lẫn bản Anh không còn
    tên: `with_carried_name` không cứu được, nhánh SQL trả về rỗng. Chữ viết thường thì bỏ, vì câu gõ không
    dấu ("han nop khi nao") toàn chữ dễ trùng nhầm tiêu đề.
    """
    asked = [turn.content for turn in request.history if turn.role == "user"]
    tokens = words(asked[-1]) if asked else []
    return " ".join(token for token in tokens if token.isascii() and not token.islower() and token.isalpha())


def from_month_start(filters: Filters, asked: str) -> Filters:
    """ "Hạn nộp sau tháng 3/2027" tính từ ngày 01/03, theo đáp án chủ dự án đã duyệt ở bộ testV2.

    Model đọc là từ 01/04 (hoặc sau 31/03) nên bỏ mất học bổng có hạn trong tháng 3. Tính rộng thì người hỏi
    vẫn thấy đủ, và câu mở đầu danh sách ghi rõ mốc đang dùng. Có ngày cụ thể thì giữ nguyên.
    """
    after, said = filters.deadlineAfter, AFTER_MONTH.search(plain(asked))
    if not (after and said):
        return filters

    is_month_end = after.day == monthrange(after.year, after.month)[1]
    start = (after - timedelta(days=1)).replace(day=1) if after.day == 1 else after.replace(day=1)
    is_asked = start.month == int(said[1]) and (not said[2] or start.year == int(said[2]))
    if not (after.day == 1 or is_month_end) or not is_asked:
        return filters
    return filters.model_copy(update={"deadlineAfter": start})


def with_carried_name(understanding: Understanding, request: ChatRequest) -> str:
    """Câu viết lại, thêm tên học bổng của lượt trước mà chỉ câu tiếng Anh còn giữ.

    Tên phải có ở cả hai câu thì nhánh SQL mới biết đang hỏi học bổng nào. Đo trên devV2FixC: 2/10 câu nối
    tiếp bị viết thành "Vào kỳ nhập học là năm nào?", rồi trả lời là không có thông tin.
    """
    asked = understanding.rewrittenVi.strip() or request.message
    if not request.history or asks_list(understanding):
        return asked
    talk = [turn.content for turn in request.history]
    titles = [source.title for turn in request.history for source in turn.sources]
    said, kept = (set(words(plain(text))) for text in ("\n".join([*talk, *titles]), asked))
    lost = []
    for name in NAME.findall(understanding.queryEn):
        own = words(plain(name))
        # Một chữ đứng riêng như "Where", "Germany" không phải tên học bổng
        is_name = len(own) > 1 or own[0] not in FILLER
        if is_name and set(own) - GENERIC <= said and set(own) - GENERIC - kept:
            lost.append(name)
    return f"{asked} ({', '.join(lost)})" if lost else asked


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
