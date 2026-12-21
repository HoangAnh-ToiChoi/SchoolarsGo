from langchain_core.runnables import RunnableConfig
from langgraph.types import StreamWriter

from chatbot.events import event
from chatbot.state import ChatState

RETRIEVAL_INTENTS = ("sql", "rag", "hybrid")


async def queue_node(state: ChatState, config: RunnableConfig, writer: StreamWriter) -> dict:
    # Vé do server cấp trước khi chạy đồ thị và trả lại trong finally, node chỉ chờ tới lượt
    queue = config["configurable"]["queue"]
    ticket = config["configurable"]["ticket"]
    await queue.wait_turn(ticket, lambda position: writer(event("queue", {"position": position})))
    return {}


def route_node(state: ChatState, writer: StreamWriter) -> dict:
    if state["understanding"].intent in RETRIEVAL_INTENTS:
        writer(event("step", "retrieve"))
    return {}


def choose_branch(state: ChatState) -> str | list[str]:
    intent = state["understanding"].intent
    # Câu lai: tra SQL và RAG song song, generate gộp kết quả của cả hai
    if intent == "hybrid":
        return ["sql", "rag"]
    return intent


def done_node(state: ChatState, writer: StreamWriter) -> dict:
    request = state["request"]
    writer(event("done", {"conversationId": request.conversationId, "intent": state["understanding"].intent}))
    return {}
