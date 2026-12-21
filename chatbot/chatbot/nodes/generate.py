import re

from langgraph.types import StreamWriter

from chatbot.graph.deps import Deps
from chatbot.graph.state import ChatState
from chatbot.schemas.chat import Doc, NumberedDoc
from chatbot.schemas.events import event

WORD_WITH_SPACE = re.compile(r"\S+\s*")


def number_docs(docs: list[Doc]) -> list[NumberedDoc]:
    # Nhiều đoạn cùng một trang (SQL + RAG cùng học bổng) dùng chung một số [n] trên thẻ nguồn
    numbers: dict[str, int] = {}
    numbered = []
    for doc in docs:
        n = numbers.setdefault(doc.url, len(numbers) + 1)
        numbered.append(NumberedDoc(**doc.model_dump(), n=n))
    return numbered


def sources_of(docs: list[NumberedDoc]) -> list[dict]:
    seen: dict[int, dict] = {}
    for doc in docs:
        seen.setdefault(
            doc.n,
            {"n": doc.n, **doc.model_dump(include={"title", "url", "updatedAt", "kind", "scholarshipId"})},
        )
    return list(seen.values())


def make_generate_node(deps: Deps):
    async def generate_node(state: ChatState, writer: StreamWriter) -> dict:
        writer(event("step", "generate"))
        reply = state.get("reply")
        if reply:
            for token in WORD_WITH_SPACE.findall(reply):
                writer(event("token", token))
            return {}
        docs = number_docs(state.get("sqlDocs", []) + state.get("ragDocs", []))
        async for token in deps.complete(state["request"], docs):
            writer(event("token", token))
        if docs:
            writer(event("sources", sources_of(docs)))
        return {}

    return generate_node
