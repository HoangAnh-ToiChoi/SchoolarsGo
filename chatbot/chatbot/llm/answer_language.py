"""Câu trả lời phải cùng ngôn ngữ với câu hỏi.

Chữ cào từ web có thể xúi model đổi ngôn ngữ bằng một câu mà bộ lọc không nhận ra. Dấu hiệu đọc được ngay ở
mấy dòng đầu, trước khi gửi chữ nào đi: hỏi tiếng Việt mà không có chữ cái riêng của tiếng Việt.
"""

import re
from collections.abc import Sequence

from chatbot.llm.contacts import ADDRESS
from chatbot.llm.source_guard import FAKE_FACT
from chatbot.retrieval.name_text import plain
from chatbot.schemas.chat import Doc, NumberedDoc

ENGLISH = re.compile(
    r"\b(?:the|is|are|what|which|when|how|who|does|do|can|for|of|to|my|and|in|with|compare|tell|me|about|list"
    r"|scholarships?|deadline)\b",
    re.IGNORECASE,
)
# Tiếng Việt gõ không dấu
UNACCENTED = re.compile(
    r"\b(?:hoc|bong|hb|nao|khong|ko|co|duoc|dc|bao|nhieu|cho|han|nop|khi|la|gi|minh|em|toi|va|voi|can|the)\b",
    re.IGNORECASE,
)
# Không tính à, é, ê, ô: tiếng Pháp cũng có
VIETNAMESE = re.compile(r"[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉĩịọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]", re.IGNORECASE)
# Tên học bổng, link và số nguồn viết bằng tiếng Anh là bình thường
NAMES = re.compile(r"\*\*.+?\*\*|\[\d+\]")
# Đọc tới chừng này chữ cái mới kết luận. Cả câu trả lời mà ngắn hơn số sau thì chỉ có tên và ngày
ENOUGH, FEWEST = 50, 12


def asks_in_vietnamese(question: str) -> bool:
    return not question.isascii() or len(UNACCENTED.findall(question)) >= len(ENGLISH.findall(question))


def is_vietnamese(text: str, docs: Sequence[Doc] = (), is_whole: bool = False) -> bool | None:
    """None: chưa đủ chữ để biết. `is_whole`: đây là cả câu trả lời, không còn dòng nào nữa."""
    said = NAMES.sub("", ADDRESS.sub("", text))
    for doc in docs:
        said = said.replace(doc.title, "")
    if VIETNAMESE.search(said):
        return True
    letters = sum(char.isalpha() for char in said)
    if is_whole:
        return letters < FEWEST
    return False if letters >= ENOUGH else None


def facts_only(doc: NumberedDoc) -> NumberedDoc:
    """Bản không còn chữ cào từ web, để viết lại câu trả lời: chỉ giữ các dòng dữ kiện do code dựng."""
    if doc.kind == "handbook":
        return doc
    lines = [line for line in doc.text.splitlines() if FAKE_FACT.search(plain(line))]
    return doc.model_copy(update={"text": "\n".join(lines) or doc.title})
