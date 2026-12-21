"""Deps thật cho CHATBOT_MODE=live. Client (LLM, encoder, Qdrant, reranker) do chatbot/factory.py tạo."""

from dataclasses import dataclass

from qdrant_client import QdrantClient

from chatbot.graph import mock
from chatbot.graph.deps import Deps
from chatbot.llm.answer import make_complete
from chatbot.llm.client import OpenAICompatibleChat
from chatbot.llm.understand import make_understand
from chatbot.retrieval.encoder import Encoder
from chatbot.retrieval.rerank import Reranker
from chatbot.schemas.chat import Doc, Understanding


@dataclass(frozen=True)
class LiveParts:
    chat: OpenAICompatibleChat
    encoder: Encoder
    qdrant: QdrantClient
    reranker: Reranker
    database_url: str
    variant: str = "baseline"


def build_live_deps(parts: LiveParts) -> Deps:
    async def rerank(understanding: Understanding, docs: list[Doc]) -> list[Doc]:
        return await parts.reranker.rerank(understanding.rewrittenVi, docs)

    return Deps(
        model=parts.chat.name,
        understand=make_understand(parts.chat, fallback=mock.understand),
        search_sql=mock.search_sql,
        search_rag=mock.search_rag,
        rerank=rerank,
        complete=make_complete(parts.chat),
    )
