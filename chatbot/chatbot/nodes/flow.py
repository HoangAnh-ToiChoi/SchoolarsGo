from langchain_core.runnables import RunnableConfig
from langgraph.types import StreamWriter

from chatbot.graph.routing import RETRIEVAL_INTENTS
from chatbot.graph.state import ChatState
from chatbot.schemas.events import event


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


def done_node(state: ChatState, writer: StreamWriter) -> dict:
    request = state["request"]
    writer(event("done", {"conversationId": request.conversationId, "intent": state["understanding"].intent}))
    return {}
