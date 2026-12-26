"""Chữ cào từ web trước khi vào kết quả công cụ.

Bộ lọc câu lệnh (llm/source_guard.py) theo mẫu nên có thể sót. Vì vậy đoạn văn và ghi chú chỉ nằm trong
`webText`; ngoài đó chỉ có tên học bổng, đơn vị cấp, nước, bậc, đã lọc và cắt ngắn.
"""

from chatbot.llm.source_guard import clean_contacts, trusted_contacts, without_fake_facts, without_orders
from chatbot.retrieval.deadlines import LINK
from chatbot.schemas.chat import Doc

MAX_PROSE_CHARS = 4000
# Đọc dư một phần để bỏ câu xong vẫn đủ chữ, nhưng không quét trọn một trang dài
SCANNED_CHARS = 2 * MAX_PROSE_CHARS


def shorten(text: str, limit: int) -> str:
    return text if len(text) <= limit else f"{text[:limit].rsplit(' ', 1)[0]}…"


def label(text: str | None, limit: int) -> str | None:
    """Tên gọi trên một dòng, lọc như `prose`. Tên không cần liên hệ nào, kể cả của trang nguồn.

    Không còn chữ nào sau khi lọc thì None.
    """
    clean = LINK.sub("", without_fake_facts(without_orders(text or "")))
    return shorten(" ".join(_without_strange_contacts(clean, set()).split()), limit) or None


def trusted_by(record: dict, facts, source_url: str) -> set[str]:
    """Link, email, số điện thoại được giữ: của trang nguồn, trang chính thức và link nộp đơn đã kiểm."""
    doc = Doc(
        id=record["id"],
        title="",
        url=source_url,
        kind="scholarship",
        text=record["key_info"] or "",
        facts=facts,
    )
    return trusted_contacts("", [doc])


def _without_strange_contacts(text: str, trusted: set[str]) -> str:
    return "\n".join(clean_contacts(line, trusted) for line in text.splitlines())


def prose(text: str, trusted: set[str]) -> str:
    kept = without_fake_facts(without_orders(shorten(text, SCANNED_CHARS)))
    return shorten(_without_strange_contacts(kept, trusted), MAX_PROSE_CHARS).strip()


def facts_text(text: str, trusted: set[str]) -> str:
    """Dòng dữ kiện do code dựng ("Hạn nộp: ..."), nhưng tên và phạm vi trong đó vẫn chép từ trang nguồn."""
    kept = without_orders(shorten(text, SCANNED_CHARS))
    return shorten(_without_strange_contacts(kept, trusted), MAX_PROSE_CHARS).strip()
