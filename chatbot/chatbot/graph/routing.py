from chatbot.graph.state import ChatState

BRANCHES = ("greeting", "outOfScope", "sql", "rag")
RETRIEVAL_INTENTS = ("sql", "rag", "hybrid")


def choose_branch(state: ChatState) -> str | list[str]:
    intent = state["understanding"].intent
    # Câu lai: tra SQL và RAG song song, generate gộp kết quả của cả hai
    if intent == "hybrid":
        return ["sql", "rag"]
    return intent
