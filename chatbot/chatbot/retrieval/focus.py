"""Chọn ngữ cảnh cho câu trả lời từ kết quả của nhánh SQL và nhánh RAG."""

from chatbot.retrieval.handbook import whole_section
from chatbot.schemas.chat import Doc


def focus(sql_docs: list[Doc], rag_docs: list[Doc]) -> list[Doc]:
    """Gọi đích danh thì đoạn RAG của học bổng khác chỉ làm model kể lan man và trích nhầm số."""
    named = {doc.scholarshipId for doc in sql_docs if doc.named}
    if named:
        rag_docs = [doc for doc in rag_docs if doc.kind == "handbook" or doc.scholarshipId in named]
        return [*sql_docs, *rag_docs]
    if any(doc.totals for doc in sql_docs):
        # Tìm danh sách theo bộ lọc: đoạn RAG chỉ thêm học bổng không khớp điều kiện được hỏi
        return sql_docs
    return [*sql_docs, *whole_section(rag_docs)]
