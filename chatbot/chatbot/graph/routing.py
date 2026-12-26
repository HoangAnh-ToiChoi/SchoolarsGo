from chatbot.graph.state import ChatState
from chatbot.schemas.chat import Understanding

BRANCHES = ("greeting", "outOfScope", "sql", "rag")
RETRIEVAL_INTENTS = ("sql", "rag", "hybrid")


def needs_sql(understanding: Understanding) -> bool:
    # Câu rag cũng tra SQL: chỉ ở đó mới biết học bổng được hỏi đã hết hạn, và mới có bảng chương trình học
    return understanding.intent in RETRIEVAL_INTENTS


def after_sql(state: ChatState) -> str:
    """Câu xếp nhầm vào nhánh SQL ("thi IELTS trước hạn bao lâu") không khớp học bổng nào: tìm ở cẩm nang."""
    alone = state["understanding"].intent == "sql"
    return "rag" if alone and not state["sqlDocs"] else "generate"


def choose_branch(state: ChatState) -> str | list[str]:
    intent = state["understanding"].intent
    # Tra SQL và RAG song song, generate gộp kết quả của cả hai
    return ["sql", "rag"] if intent in ("rag", "hybrid") else intent
