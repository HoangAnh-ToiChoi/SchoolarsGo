"""Đọc kiểu câu hỏi bằng code: tìm danh sách, chỉ hỏi bản còn nộp được, đòi toàn phần.

So trên chữ thường bỏ dấu của câu đã viết lại và bản tiếng Anh.
"""

import re

from chatbot.retrieval.name_match import GENERIC, plain, words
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
# Chữ hay gặp ở câu tìm danh sách bằng tiếng Anh mà không phải ngành hay chủ đề
FILLER = GENERIC | frozenset(
    "abroad accept accepting after all also am any anyone are as available be before between can close "
    "closed closing could current currently do does end ending find get give good has have help i if is it "
    "me more my need now offer offered offering offers other out please possible scores see show some soon "
    "still suggest that their there these they this time want will would".split()
)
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


def has_topic(understanding: Understanding) -> bool:
    """Còn đòi ngành hay chủ đề ("agriculture scholarships in Japan"), thứ bộ lọc của SQL không có."""
    asked = set(words(plain(understanding.queryEn))) - FILLER
    return any(not word.isdigit() for word in asked - set(words(plain(understanding.filters.country or ""))))


def has_filters(filters: Filters) -> bool:
    return bool(filters.model_dump(exclude={"scholarshipId"}, exclude_none=True))


def has_limits(filters: Filters) -> bool:
    """Điều kiện chỉ nhánh SQL lọc được: tìm theo nghĩa không so được ngày và điểm."""
    return bool(filters.model_dump(exclude={"scholarshipId", "country", "degree"}, exclude_none=True))
