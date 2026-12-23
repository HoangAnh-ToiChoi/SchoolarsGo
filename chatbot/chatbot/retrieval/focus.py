"""Câu hỏi đích danh hay câu tìm danh sách, và bỏ khỏi ngữ cảnh những học bổng không được hỏi."""

import re

from chatbot.retrieval.name_match import plain
from chatbot.schemas.chat import Doc, Filters, Understanding

LIST = re.compile(
    r"\b(nhung|cac|mot so|vai|tat ca|bao nhieu) (hoc bong|suat hoc bong|chuong trinh)\b"
    r"|\bhoc bong (nao|gi|khac|tuong tu)\b|\bco hoc bong( \w+){1,3} nao\b"
    r"|\b(danh sach|liet ke|ke ten|goi y)\b"
    r"|\b(list|other|similar|which|what|all|any) (of )?(the )?([a-z']+ ){0,2}scholarships\b"
)
# "Nên chọn học bổng nào giữa A và B" hỏi về đúng A và B
COMPARE = re.compile(
    r"\b(so sanh|khac nhau|khac gi|giong nhau|compare|comparison|versus|vs|difference)\b"
    r"|\bnen (chon|nop|apply|dang ky)\b"
)


def asks_list(understanding: Understanding) -> bool:
    text = plain(f"{understanding.rewrittenVi}\n{understanding.queryEn}")
    return bool(LIST.search(text)) and not COMPARE.search(text)


def has_filters(filters: Filters) -> bool:
    return bool(filters.model_dump(exclude={"scholarshipId"}, exclude_none=True))


def focus(sql_docs: list[Doc], rag_docs: list[Doc]) -> list[Doc]:
    """Gọi đích danh thì đoạn RAG của học bổng khác chỉ làm model kể lan man và trích nhầm số."""
    named = {doc.scholarshipId for doc in sql_docs if doc.named}
    if not named:
        return [*sql_docs, *rag_docs]
    kept = [doc for doc in rag_docs if doc.kind == "handbook" or doc.scholarshipId in named]
    return [*sql_docs, *kept]
