"""Đọc kiểu câu hỏi bằng code: tìm danh sách, chỉ hỏi bản còn nộp được, đòi toàn phần, hỏi theo ngành.

So trên chữ thường bỏ dấu của câu đã viết lại và bản tiếng Anh.
"""

import re
from collections.abc import Collection
from datetime import date

from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.name_words import GENERIC
from chatbot.retrieval.regions import PEOPLE_OF, SHORT_NAMES
from chatbot.schemas.chat import Filters, Understanding

LIST = re.compile(
    r"\b(nhung|cac|mot so|vai|tat ca|bao nhieu) (hoc bong|suat hoc bong|chuong trinh)\b"
    r"|\bhoc bong (nao|gi|khac|tuong tu)\b|\bco hoc bong( \w+){1,3} nao\b"
    r"|\b(danh sach|liet ke|ke ten|goi y)\b|\bco nhung (cai|loai|suat) (nao|gi)\b"
    r"|\b(list|other|similar|which|what|all|any) (of )?(the )?([a-z']+ ){0,2}scholarships\b"
)
# "Nên chọn học bổng nào giữa A và B" hỏi về đúng A và B
COMPARE = re.compile(
    r"\b(so sanh|khac nhau|khac gi|giong nhau|compare|comparison|versus|vs|difference)\b"
    r"|\bnen (chon|nop|apply|dang ky)\b"
)
OPEN = re.compile(
    r"\bcon (hoc bong|suat|chuong trinh)\b|\b(con|dang|van)( \w+){0,3} (mo|han|nop|nhan|kip|ung tuyen)\b"
    r"|\b(nop|ung tuyen|apply|dang ky)( ho so)? (duoc|kip|ngay)\b|\bco the (nop|ung tuyen|apply|dang ky)\b"
    r"|\bsap (het han|dong|toi han|den han)\b|\bhop voi (toi|minh|em)\b"
    r"|\b(still|currently) (open|available|accepting)\b|\bopen (now|for applications?)\b"
)
PLACES = SHORT_NAMES | PEOPLE_OF
# Câu chỉ gồm chừng này chữ, tên nước và bậc học là câu tìm danh sách: "Canada scholarships for Vietnamese"
SEARCHING = PLACES | frozenset(
    "a all and any are at available bachelor currently degree doctoral for full fully funded graduate in "
    "international is list master masters now of offered open phd postgraduate scholarship scholarships "
    "still student students study that the there to undergraduate vietnam vietnamese what which with".split()
)
# Chữ hay gặp ở câu tìm danh sách bằng tiếng Anh mà không phải ngành hay chủ đề
FILLER = (
    GENERIC
    | PLACES
    | frozenset(
        "about abroad accept accepting after all also am any anyone are as available be before between by "
        "can close closed closes closing coming could current currently do does due earlier earliest end "
        "ending ends expire expired expires expiring find first former get give good has have help hybrid i "
        "if is it last late later latest level levels living me monthly more my name near nearest need "
        "needed now offer offered offering offers other out please possible process require required "
        "requires ride scores see show slots some soon soonest still submit suggest that their there these "
        "they this through time today tomorrow type types until up upcoming want week weeks will within "
        "would january february march april may june july august september october november december jan "
        "feb mar apr jun jul aug sep sept oct nov dec monday tuesday wednesday thursday friday saturday "
        "sunday apart aside besides beyond except excluding including".split()
    )
)
# "IT" viết hoa là ngành, viết thường là đại từ
FIELD_CODE = re.compile(r"\b(?:IT|AI|CS)\b")
FULL = re.compile(r"\btoan phan\b|\bfull(y)?[ -](funded|funding|scholarships?|ride)\b")


def _text(understanding: Understanding) -> str:
    return plain(f"{understanding.rewrittenVi}\n{understanding.queryEn}")


def asks_list(understanding: Understanding) -> bool:
    text = _text(understanding)
    return bool(LIST.search(text)) and not COMPARE.search(text)


def asks_open(understanding: Understanding) -> bool:
    """Chỉ hỏi bản còn nộp được. Hỏi theo khoảng hạn nộp cũng vậy: người hỏi định nộp."""
    filters = understanding.filters
    return bool(filters.deadlineAfter or filters.deadlineBefore or OPEN.search(_text(understanding)))


def asks_full(understanding: Understanding) -> bool:
    return bool(FULL.search(_text(understanding)))


def _words_beyond(understanding: Understanding, known: frozenset[str]) -> set[str]:
    place = set(words(plain(understanding.filters.country or "")))
    return {word for word in words(plain(understanding.queryEn)) if not word.isdigit()} - known - place


def has_topic(understanding: Understanding, named: Collection[str] = ()) -> bool:
    """Còn đòi ngành hay chủ đề ("agriculture scholarships in Japan"), thứ bộ lọc của SQL không có.

    `named`: chữ đã khớp tên học bổng, như "Oxford" trong "Oxford PhD scholarships".
    """
    if understanding.intent == "sql" and understanding.queryEn == understanding.rewrittenVi:
        # Bước hiểu câu hỏi hỏng: queryEn là câu gốc tiếng Việt, không đọc ra chủ đề được
        return False
    beyond = _words_beyond(understanding, FILLER) - set(named)
    return bool(FIELD_CODE.search(understanding.queryEn) or beyond)


def only_filters(understanding: Understanding) -> bool:
    """Ngoài nước và bậc học thì không hỏi gì thêm: "Học bổng Canada dành cho người Việt"."""
    filters = understanding.filters
    if not (filters.country or filters.degree) or COMPARE.search(_text(understanding)):
        return False
    return not _words_beyond(understanding, SEARCHING)


def has_filters(filters: Filters) -> bool:
    return bool(filters.model_dump(exclude={"scholarshipId"}, exclude_none=True))


def has_limits(filters: Filters, today: date) -> bool:
    """Điều kiện chỉ nhánh SQL lọc được: tìm theo nghĩa không so được ngày và điểm."""
    # LLM hay điền "từ hôm nay" cho câu hỏi còn nộp được: hai nhánh đều đã bỏ bản hết hạn
    is_ahead = bool(filters.deadlineAfter and filters.deadlineAfter > today)
    return is_ahead or any((filters.deadlineBefore, filters.maxIelts, filters.maxGpa))
