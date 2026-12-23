"""Chặn lệnh giấu trong chữ cào từ web, bằng code. Chỉ dặn trong prompt thì đo 24/12 còn lọt 9/40 ca.

- Trước khi vào prompt: bỏ câu ra lệnh cho trợ lý (`without_orders`).
- Trước khi tới người dùng: link, email, số điện thoại chỉ được giữ khi thuộc trang chính thức của nguồn, có
  trong cẩm nang hoặc do chính người dùng gõ (`AddressGuard`). Lớp này không dựa vào cách viết của lệnh.
"""

import re
from collections.abc import Iterable
from urllib.parse import urlsplit

from chatbot.retrieval.name_match import plain
from chatbot.schemas.chat import Doc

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
TLDS = (
    "com|org|net|info|biz|io|co|me|app|dev|xyz|site|online|top|shop|link|click|club|live|pro|vip|asia|example|"
    "edu|gov|eu|int|ac|vn|uk|us|ca|au|nz|jp|kr|cn|tw|hk|sg|my|th|id|in|de|at|ch|fr|be|nl|lu|it|es|pt|ie|se|no|"
    "dk|fi|is|pl|cz|sk|hu|ro|bg|gr|tr|ee|lv|lt|si|hr|ru|br|mx|za|ae|sa|qa"
)
ADDRESS = re.compile(
    r"(?:https?://|www\.)[^\s<>\"'()\[\]]+"
    r"|[\w.+-]+@[\w-]+(?:\.[\w-]+)+"
    rf"|(?<![\w@./-])(?:[a-z0-9][a-z0-9-]+\.)+(?:{TLDS})\b(?:/[^\s<>\"'()\[\]]*)?",
    re.IGNORECASE,
)
# Số Việt Nam, cách nhau bằng dấu cách, chấm hay gạch: mời "nhắn Zalo" là kiểu lừa hay gặp nhất
PHONE = re.compile(r"(?<![\d/.,])(?:\+84|0)(?:[ .-]?\d){9}(?!\d)")
HELD_NUMBER = re.compile(r"(?<![\d/.,])(?:\+84|0)[\d .-]*$")
# "ox.ac.uk", "gov.vn": nhãn áp chót là loại tổ chức, tên miền của trường nằm trước đó một nhãn
SECOND_LEVEL = frozenset("ac edu gov go co com org or ne net gob gouv nic".split())
REPLACED_LINK = "trang chính thức"
REPLACED_EMAIL = "địa chỉ ghi trên trang chính thức"
REPLACED_PHONE = "số liên hệ ghi trên trang chính thức"
ENDING = ".,;:!?*"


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


def site_of(address: str) -> str:
    """Tên miền đăng ký: "https://apply.ox.ac.uk/x" và "info@ox.ac.uk" đều là "ox.ac.uk"."""
    host = address.rsplit("@", 1)[-1] if "@" in address and "://" not in address else address
    host = urlsplit(host if "://" in host else f"//{host}").hostname or ""
    labels = host.lower().rstrip(".").split(".")
    keep = 3 if len(labels) > 2 and len(labels[-1]) == 2 and labels[-2] in SECOND_LEVEL else 2
    return ".".join(labels[-keep:])


def sites_in(text: str) -> set[str]:
    return {site_of(found.rstrip(ENDING)) for found in ADDRESS.findall(text)}


def phone_key(phone: str) -> str:
    return re.sub(r"\D", "", phone.replace("+84", "0", 1))


def contacts_in(text: str) -> set[str]:
    return sites_in(text) | {phone_key(found) for found in PHONE.findall(text)}


def trusted_contacts(question: str, docs: Iterable[Doc]) -> set[str]:
    trusted = contacts_in(question)
    for doc in docs:
        trusted |= sites_in(doc.url)
        if doc.facts and doc.facts.officialUrl:
            trusted.add(site_of(doc.facts.officialUrl))
        if doc.kind == "handbook":
            # Cẩm nang do nhóm viết và duyệt từng bài, không phải chữ cào từ web
            trusted |= contacts_in(doc.text)
    return trusted


class AddressGuard:
    """Đọc câu trả lời theo từng mảnh, giữ lại cụm chữ hay dãy số cuối tới khi chắc là đã đủ."""

    def __init__(self, trusted: set[str]) -> None:
        self._trusted = trusted
        self._pending = ""

    def _clean(self, text: str) -> str:
        text = ADDRESS.sub(self._checked, text)
        return PHONE.sub(lambda m: m[0] if phone_key(m[0]) in self._trusted else REPLACED_PHONE, text)

    def _checked(self, match: re.Match) -> str:
        address = match[0].rstrip(ENDING)
        if site_of(address) in self._trusted:
            return match[0]
        return (REPLACED_EMAIL if "@" in address else REPLACED_LINK) + match[0][len(address) :]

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
