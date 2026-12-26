"""Deps thật cho CHATBOT_MODE=live. Client (LLM, encoder, Qdrant, reranker) do chatbot/factory.py tạo."""

import dataclasses
from dataclasses import dataclass

from qdrant_client import QdrantClient

from chatbot.config.settings import COLLECTION
from chatbot.data.open_filter import vn_today
from chatbot.graph import mock
from chatbot.graph.deps import Deps
from chatbot.llm.answer import make_complete
from chatbot.llm.client import OpenAICompatibleChat
from chatbot.llm.understand import make_understand
from chatbot.retrieval.deadlines import make_lookup_facts
from chatbot.retrieval.encoder import Encoder
from chatbot.retrieval.rag_live import make_search_rag
from chatbot.retrieval.readiness import ReadyCheck
from chatbot.retrieval.rerank import Reranker
from chatbot.retrieval.sql_tools import Connect, make_search_sql
from chatbot.retrieval.warmer import Warmer
from chatbot.schemas.chat import Doc, Understanding
from chatbot.telemetry.metrics import timed, timed_stream
from chatbot.telemetry.samples import make_purge
from chatbot.telemetry.store import make_over_limit, make_record_turn

# Postgres local tắt thì báo lỗi nhanh, không treo lượt chat
CONNECT_TIMEOUT = 5


@dataclass(frozen=True)
class LiveParts:
    chat: OpenAICompatibleChat
    encoder: Encoder
    qdrant: QdrantClient
    reranker: Reranker
    connect: Connect
    collection: str = COLLECTION
    variant: str = "baseline"
    warm_interval: float = 0.0
    warm_window: float = 0.0
    max_turns_per_day: int = 0


def with_metrics(deps: Deps) -> Deps:
    """Bọc từng bước để đo độ trễ (time.perf_counter), đếm lần gọi tool và số tài liệu vào turn_metrics."""
    return dataclasses.replace(
        deps,
        understand=timed("understand", deps.understand),
        search_sql=timed("sql", deps.search_sql, tool=True),
        search_rag=timed("rag", deps.search_rag, tool=True),
        rerank=timed("rerank", deps.rerank),
        complete=timed_stream("generate", deps.complete),
        report_turn=True,
    )


def build_live_deps(parts: LiveParts) -> Deps:
    async def rerank(understanding: Understanding, docs: list[Doc]) -> list[Doc]:
        return await parts.reranker.rerank(understanding.rewrittenVi, docs)

    warmer = (
        Warmer(parts.encoder.encode, parts.warm_interval, parts.warm_window) if parts.warm_interval else None
    )
    deps = Deps(
        model=parts.chat.name,
        understand=make_understand(parts.chat, fallback=mock.understand),
        search_sql=make_search_sql(parts.connect),
        search_rag=make_search_rag(
            parts.encoder,
            parts.qdrant,
            make_lookup_facts(parts.connect, vn_today),
            collection=parts.collection,
        ),
        rerank=rerank,
        complete=make_complete(parts.chat),
        record_turn=make_record_turn(parts.connect, parts.chat.name, parts.variant),
        warmer=warmer,
        is_ready=ReadyCheck(parts.connect, parts.qdrant, parts.collection),
        is_over_limit=(
            make_over_limit(parts.connect, parts.max_turns_per_day) if parts.max_turns_per_day else None
        ),
        on_start=make_purge(parts.connect),
    )
    return with_metrics(deps)
