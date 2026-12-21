from collections.abc import AsyncIterator

from langgraph.graph import END, START, StateGraph
from langgraph.graph.state import CompiledStateGraph

from chatbot.chat_queue import ChatQueue, Ticket
from chatbot.deps import Deps
from chatbot.nodes.flow import choose_branch, done_node, queue_node, route_node
from chatbot.nodes.generate import make_generate_node
from chatbot.nodes.replies import greeting_node, out_of_scope_node
from chatbot.nodes.retrieve import make_rag_node, make_sql_node
from chatbot.nodes.understand import make_understand_node
from chatbot.schemas import ChatRequest
from chatbot.state import ChatState

BRANCHES = ("greeting", "outOfScope", "sql", "rag")


def build_graph(deps: Deps) -> CompiledStateGraph:
    """queue → understand → route → (greeting | outOfScope | sql | rag | sql + rag) → generate → done."""
    builder = StateGraph(ChatState)
    builder.add_node("queue", queue_node)
    builder.add_node("understand", make_understand_node(deps))
    builder.add_node("route", route_node)
    builder.add_node("greeting", greeting_node)
    builder.add_node("outOfScope", out_of_scope_node)
    builder.add_node("sql", make_sql_node(deps))
    builder.add_node("rag", make_rag_node(deps))
    builder.add_node("generate", make_generate_node(deps))
    builder.add_node("done", done_node)

    builder.add_edge(START, "queue")
    builder.add_edge("queue", "understand")
    builder.add_edge("understand", "route")
    builder.add_conditional_edges("route", choose_branch, list(BRANCHES))
    # sql và rag xong cùng một bước nên generate chỉ chạy một lần, đọc cả sqlDocs lẫn ragDocs
    for branch in BRANCHES:
        builder.add_edge(branch, "generate")
    builder.add_edge("generate", "done")
    builder.add_edge("done", END)
    return builder.compile()


async def stream_events(
    graph: CompiledStateGraph, request: ChatRequest, queue: ChatQueue, ticket: Ticket
) -> AsyncIterator[dict]:
    config = {"configurable": {"queue": queue, "ticket": ticket}}
    async for item in graph.astream({"request": request}, config=config, stream_mode="custom"):
        yield item
