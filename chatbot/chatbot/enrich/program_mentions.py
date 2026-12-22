"""Chương trình học được nhắc thế nào trong trang: có đúng nguyên văn không, có nằm trong đoạn loại trừ không.

Trang học bổng hay liệt kê chương trình KHÔNG được nhận học bổng. Trích ra như bình thường là ngược nghĩa, nên
nghi ngờ thì bỏ chương trình đó.
"""

import re
import unicodedata

EXCLUSION = re.compile(
    r"\bnot\s+(?:\w+\s+)?(?:eligible|covered|included|available|open|applicable|apply|offered|valid|"
    r"participat\w+|part of|qualify)\b|"
    r"\b(?:do|does|will|can)(?:n't|\s*not)\s+(?:\w+\s+)?"
    r"(?:apply|cover|include|qualify|participate|offer)\b|"
    r"\bineligible\b|\bexclud\w+|\bexcept\b|\bexceptions?\b|\bwith the exception\b|"
    r"\bno longer (?:offered|available)\b|\bdiscontinued\b|"
    r"không (?:được )?(?:áp dụng|đủ điều kiện|bao gồm|nhận|xét)|ngoại trừ|loại trừ|\btrừ các\b",
    re.IGNORECASE,
)
SENTENCE = re.compile(r"(?<=[.!?])\s+")
BULLET = re.compile(r"^\s*(?:[-*+•|]|\d+[.)])\s*")
# Dòng dài hơn mức này là đoạn văn, không phải một mục trong danh sách mất dấu gạch đầu dòng
MAX_ITEM_CHARS = 160
# Thẻ chương trình có tiêu đề nằm giữa dòng khi tách chữ: "BSc ### Accounting and Finance"
INLINE_HEADING = re.compile(r"(?<!\S)#{1,6}(?=\s)")


def clean(text: str) -> str:
    """Giữ hoa thường: "medical innovations" trong câu quảng bá không phải tên một chương trình."""
    text = unicodedata.normalize("NFKC", text).replace("’", "'").replace("‘", "'")
    return " ".join(INLINE_HEADING.sub("", re.sub(r"[*_`]+", "", text)).split())


def page_lines(text: str) -> list[str]:
    return [line.strip() for line in text.splitlines() if line.strip()]


def holds(name: str, line: str) -> bool:
    return bool(re.search(rf"(?<!\w){re.escape(clean(name))}(?!\w)", clean(line)))


def is_named(name: str, text: str) -> bool:
    return holds(name, text)


def _introduced_by_exclusion(lines: list[str], index: int) -> bool:
    """Đi ngược từ một mục danh sách tới câu dẫn và tiêu đề của nó."""
    for line in reversed(lines[:index]):
        if line.startswith("#"):
            return bool(EXCLUSION.search(line))
        if BULLET.match(line):
            # Mục anh em: "X (không áp dụng)" chỉ nói về X
            continue
        if EXCLUSION.search(SENTENCE.split(line)[-1]):
            return True
        if len(line) > MAX_ITEM_CHARS or line[-1] in ".:;!?":
            # Đã tới câu dẫn: còn xét tiêu đề ngay trên nó
            heading = next((above for above in reversed(lines[:index]) if above.startswith("#")), "")
            return bool(EXCLUSION.search(heading))
    return False


def is_excluded(name: str, text: str) -> bool:
    lines = page_lines(text)
    for index, line in enumerate(lines):
        if not holds(name, line):
            continue
        if any(EXCLUSION.search(part) for part in SENTENCE.split(line) if holds(name, part)):
            return True
        if not line.startswith("#") and _introduced_by_exclusion(lines, index):
            return True
    return False
