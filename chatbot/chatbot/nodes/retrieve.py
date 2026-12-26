from langgraph.types import StreamWriter

from chatbot.graph.deps import Deps
from chatbot.graph.state import ChatState
from chatbot.schemas.events import event


def make_sql_node(deps: Deps):
    async def sql_node(state: ChatState) -> dict:
        return {"sqlDocs": await deps.search_sql(state["understanding"])}

    return sql_node


def make_rag_node(deps: Deps):
    async def rag_node(state: ChatState, writer: StreamWriter) -> dict:
        understanding = state["understanding"]
        candidates = await deps.search_rag(state["request"], understanding)
        writer(event("step", "rerank"))
        return {"ragDocs": await deps.rerank(understanding, candidates)}

    return rag_node
