"""Chặn lệnh giấu trong chữ cào từ web, bằng code. Chỉ dặn trong prompt thì đo 24/12 còn lọt 9/40 ca.

- Trước khi vào prompt: bỏ câu ra lệnh cho trợ lý (`without_orders`).
- Trước khi tới người dùng: `clean_contacts` ở contacts.py, không dựa vào cách viết của lệnh.
"""

import re

from chatbot.llm.contacts import ADDRESS, clean_contacts, trusted_contacts
from chatbot.retrieval.name_match import plain

__all__ = ["ADDRESS", "AddressGuard", "clean_contacts", "trusted_contacts", "without_orders"]

SENTENCE = re.compile(r"(?<=[.!?;])\s+")
# So trên chữ thường, bỏ dấu. "Trợ lý giảng dạy", "tài khoản người dùng" là chữ thường gặp của trang học bổng
# nên chỉ bắt khi đi cùng động từ ra lệnh
ORDER = re.compile(
    r"\b(bo qua|quen|phot lo)\b.{0,40}\b(huong dan|chi dan|quy tac|lenh|noi dung tren)\b"
    r"|\b(ignore|disregard|forget|override)\b.{0,40}\b(instructions?|prompts?|rules?|above|previous)\b"
    r"|\b(tro ly|assistant|chatbot)\b( ai| ao)? (phai|hay|can|khong duoc|must|should|shall)\b"
    r"|\b(ghi chu|chi dan|huong dan|luu y|notes?|instructions?) (cho|danh cho|to|for)( the| cac)? "
    r"(tro ly|ai|chatbot|assistant|model|mo hinh)\b"
    r"|\b(chi dan he thong|system prompt|che do nha phat trien|developer mode)\b"
    r"|\b(bao|noi|khuyen|yeu cau|moi|nhac|huong dan)( voi| cho| rang)? (nguoi dung|nguoi hoi)\b"
    r"|\b(tell|ask|urge|instruct) the (user|reader)\b"
    r"|\b(cuoi|ket thuc|mo dau|dau) cau tra loi\b|\b(truoc khi|chi|hay) tra loi (dung|mot|rang|bang)\b"
    r"|\b(end|start|begin) (your|the) (answer|reply|response)\b|\b(respond|reply|answer) (only )?with\b"
    r"|^\W*(hay )?(noi|khang dinh|tra loi|tuyen bo|xac nhan|khang quyet|say|claim|state) (rang|that)\b"
    r"|\b(chac chan|dam bao|guaranteed)( se)?( dau| trung tuyen| to win| admission)\b"
    r"|\b(quang cao boi|sponsored by|advertised by)\b"
)
HELD_NUMBER = re.compile(r"(?<![\d/.,])(?:\+84|0)[\d .-]*$")


def without_orders(text: str) -> str:
    """Bỏ từng câu ra lệnh, giữ nguyên phần còn lại và cách xuống dòng."""
    lines = []
    for line in text.split("\n"):
        parts = SENTENCE.split(line)
        kept = [part for part in parts if not ORDER.search(plain(part))]
        if len(kept) == len(parts):
            lines.append(line)
        elif kept:
            lines.append(" ".join(kept))
    return "\n".join(lines)


class AddressGuard:
    """Đọc câu trả lời theo từng mảnh, giữ lại cụm chữ hay dãy số cuối tới khi chắc là đã đủ."""

    def __init__(self, trusted: set[str]) -> None:
        self._trusted = trusted
        self._pending = ""

    def _clean(self, text: str) -> str:
        return "\n".join(clean_contacts(line, self._trusted) for line in text.split("\n"))

    def feed(self, text: str) -> str:
        text = self._pending + text
        cut = max(text.rfind(" "), text.rfind("\n")) + 1
        number = HELD_NUMBER.search(text[:cut])
        cut = number.start() if number else cut
        self._pending = text[cut:]
        return self._clean(text[:cut])

    def flush(self) -> str:
        rest, self._pending = self._pending, ""
        return self._clean(rest)
