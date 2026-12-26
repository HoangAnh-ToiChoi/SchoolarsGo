from collections.abc import AsyncIterator

from langgraph.graph import END, START, StateGraph
from langgraph.graph.state import CompiledStateGraph

from chatbot.graph.chat_queue import ChatQueue, Ticket
from chatbot.graph.deps import Deps
from chatbot.graph.routing import BRANCHES, after_sql, choose_branch
from chatbot.graph.state import ChatState
from chatbot.nodes.flow import done_node, queue_node, route_node
from chatbot.nodes.generate import make_generate_node
from chatbot.nodes.replies import greeting_node, out_of_scope_node
from chatbot.nodes.retrieve import make_rag_node, make_sql_node
from chatbot.nodes.understand import make_understand_node
from chatbot.schemas.chat import ChatRequest


def build_graph(deps: Deps) -> CompiledStateGraph:
    """queue → understand → route → (greeting | outOfScope | sql | rag | sql + rag) → generate → done."""
    builder = StateGraph(ChatState)
    nodes = {
        "queue": queue_node,
        "understand": make_understand_node(deps),
        "route": route_node,
        "greeting": greeting_node,
        "outOfScope": out_of_scope_node,
        "sql": make_sql_node(deps),
        "rag": make_rag_node(deps),
        "generate": make_generate_node(deps),
        "done": done_node,
    }
    for name, node in nodes.items():
        builder.add_node(name, node)
    builder.add_edge(START, "queue")
    builder.add_edge("queue", "understand")
    builder.add_edge("understand", "route")
    builder.add_conditional_edges("route", choose_branch, list(BRANCHES))
    # sql và rag xong cùng một bước nên generate chỉ chạy một lần, đọc cả sqlDocs lẫn ragDocs
    for branch in BRANCHES:
        if branch != "sql":
            builder.add_edge(branch, "generate")
    builder.add_conditional_edges("sql", after_sql, ["rag", "generate"])
    builder.add_edge("generate", "done")
    builder.add_edge("done", END)
    return builder.compile()


async def stream_events(
    graph: CompiledStateGraph, request: ChatRequest, queue: ChatQueue, ticket: Ticket
) -> AsyncIterator[dict]:
    config = {"configurable": {"queue": queue, "ticket": ticket}}
    async for item in graph.astream({"request": request}, config=config, stream_mode="custom"):
        yield item
