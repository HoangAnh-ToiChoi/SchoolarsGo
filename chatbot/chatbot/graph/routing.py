from chatbot.graph.state import ChatState
from chatbot.retrieval.programs import asks_programs
from chatbot.schemas.chat import Understanding

BRANCHES = ("greeting", "outOfScope", "sql", "rag")
RETRIEVAL_INTENTS = ("sql", "rag", "hybrid")


def needs_sql(understanding: Understanding) -> bool:
    # Chương trình học chỉ có trong bảng programs: câu hỏi về nó phải tra SQL dù LLM xếp vào rag
    return understanding.intent in ("sql", "hybrid") or (
        understanding.intent == "rag" and asks_programs(understanding)
    )


def choose_branch(state: ChatState) -> str | list[str]:
    understanding = state["understanding"]
    # Câu lai: tra SQL và RAG song song, generate gộp kết quả của cả hai
    if understanding.intent == "hybrid" or (understanding.intent == "rag" and needs_sql(understanding)):
        return ["sql", "rag"]
    return understanding.intent
