from langgraph.types import StreamWriter

from chatbot.graph.deps import Deps
from chatbot.graph.state import ChatState
from chatbot.schemas.events import event


def make_understand_node(deps: Deps):
    async def understand_node(state: ChatState, writer: StreamWriter) -> dict:
        writer(event("step", "understand"))
        return {"understanding": await deps.understand(state["request"])}

    return understand_node
