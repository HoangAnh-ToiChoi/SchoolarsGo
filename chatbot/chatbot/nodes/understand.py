from langgraph.types import StreamWriter

from chatbot.deps import Deps
from chatbot.events import event
from chatbot.state import ChatState


def make_understand_node(deps: Deps):
    async def understand_node(state: ChatState, writer: StreamWriter) -> dict:
        writer(event("step", "understand"))
        return {"understanding": await deps.understand(state["request"])}

    return understand_node
