"""Các giai đoạn eval, dùng lại đúng hàm của pipeline thật: understand → retrieve → rerank → generate.

Chạy lần lượt cả bộ câu cho từng giai đoạn (không chạy cả lượt cho từng câu) để mỗi lúc chỉ nạp một model:
máy 8 GB nạp bge-m3 và reranker cùng lúc thì swap. "Hôm nay" luôn là asOf của câu, không phải ngày chạy.
"""

import time
from datetime import date

from chatbot.config.settings import COLLECTION
from chatbot.graph import mock
from chatbot.graph.routing import RETRIEVAL_INTENTS, needs_sql
from chatbot.llm.answer import make_complete
from chatbot.llm.day_check import wrong_days
from chatbot.llm.understand import make_understand
from chatbot.nodes.generate import number_docs
from chatbot.nodes.replies import GREETING_REPLY, OUT_OF_SCOPE_REPLY
from chatbot.retrieval.deadlines import make_lookup_facts
from chatbot.retrieval.focus import focus
from chatbot.retrieval.rag_live import make_search_rag
from chatbot.retrieval.rerank import KEEP
from chatbot.retrieval.sql_tools import make_search_sql
from chatbot.schemas.chat import ChatRequest, Doc, Understanding
from chatbot.telemetry.metrics import start_turn

VARIANTS = ("none", "bge", "bge8")
CANNED = {"greeting": GREETING_REPLY, "outOfScope": OUT_OF_SCOPE_REPLY}


def request_of(item: dict) -> ChatRequest:
    return ChatRequest(message=item["question"], history=item["history"])


def elapsed_ms(start: float) -> float:
    return round((time.perf_counter() - start) * 1000, 1)


async def understand_item(item: dict, chat) -> dict:
    used_fallback = False

    async def fallback(request: ChatRequest) -> Understanding:
        nonlocal used_fallback
        used_fallback = True
        return await mock.understand(request)

    today = date.fromisoformat(item["asOf"])
    await chat.ready()
    metrics, start = start_turn(), time.perf_counter()
    result = await make_understand(chat, fallback, lambda: today)(request_of(item))
    return {
        "id": item["id"],
        "understanding": result.model_dump(mode="json"),
        "fallback": used_fallback,
        "ms": elapsed_ms(start),
        "rateLimited": metrics.rate_limited,
        "tokens": [metrics.tokens_in, metrics.tokens_out],
    }


def raw_understanding(item: dict) -> dict:
    """Lượt không dùng LLM: truy bằng đúng câu người dùng gõ, không viết lại, không lọc, luôn đi nhánh RAG."""
    question = item["question"]
    result = Understanding(rewrittenVi=question, queryEn=question, intent="rag")
    return {"id": item["id"], "understanding": result.model_dump(mode="json"), "fallback": False, "ms": 0.0,
            "rateLimited": 0, "tokens": [0, 0]}  # fmt: skip


async def retrieve_item(
    item: dict, understanding: Understanding, encoder, qdrant, connect, collection: str = COLLECTION
) -> dict:
    row = {"id": item["id"], "sqlDocs": [], "candidates": [], "facts": {}, "sqlMs": 0.0, "ragMs": 0.0}
    today = date.fromisoformat(item["asOf"])
    if needs_sql(understanding):
        start = time.perf_counter()
        docs = await make_search_sql(connect, lambda: today)(understanding)
        row["sqlDocs"], row["sqlMs"] = [doc.model_dump() for doc in docs], elapsed_ms(start)
    if understanding.intent in ("rag", "hybrid") or (understanding.intent == "sql" and not row["sqlDocs"]):
        start = time.perf_counter()
        lookup = make_lookup_facts(connect, lambda: today)
        docs = await make_search_rag(encoder, qdrant, lookup, collection=collection)(
            request_of(item), understanding
        )
        row["candidates"], row["ragMs"] = [doc.id for doc in docs], elapsed_ms(start)
        # corpus.json chỉ có chữ của đoạn; tình trạng hạn nộp phụ thuộc asOf nên lưu theo từng câu
        row["facts"] = {doc.scholarshipId: doc.facts.model_dump() for doc in docs if doc.facts}
    return row


def rerank_item(item_id: str, query: str, docs: list[Doc], reranker) -> dict:
    start = time.perf_counter()
    scores = reranker.scores(query, docs) if docs else []
    return {"id": item_id, "scores": scores, "ms": elapsed_ms(start)}


def rag_ids(candidates: list[str], scores: list[float] | None, variant: str) -> list[str]:
    """Đoạn RAG đưa vào prompt theo từng cấu hình; bge8 dùng lại điểm của 8 ứng viên đầu."""
    if variant == "none":
        return candidates[:KEEP]
    if scores is None or len(scores) != len(candidates):
        raise ValueError(f"thiếu điểm rerank cho cấu hình {variant}")
    pool = range(len(candidates))[:8] if variant == "bge8" else range(len(candidates))
    return [candidates[i] for i in sorted(pool, key=lambda i: scores[i], reverse=True)[:KEEP]]


def context_docs(retrieved: dict, scores: list[float] | None, variant: str, corpus: dict) -> list[Doc]:
    ids = rag_ids(retrieved["candidates"], scores, variant)
    facts = retrieved.get("facts", {})
    found = [{**corpus[doc_id], "facts": facts.get(corpus[doc_id].get("scholarshipId"))} for doc_id in ids]
    return focus([Doc(**doc) for doc in retrieved["sqlDocs"]], [Doc(**doc) for doc in found])


async def generate_item(item: dict, intent: str, docs: list[Doc], chat) -> dict:
    row = {"id": item["id"], "error": None, "ttftMs": 0.0, "ms": 0.0, "rateLimited": 0, "tokens": [0, 0]}
    if intent not in RETRIEVAL_INTENTS:
        return {**row, "answer": CANNED[intent], "canned": True}
    await chat.ready()
    today, numbered = date.fromisoformat(item["asOf"]), number_docs(docs)
    metrics, start, parts = start_turn(), time.perf_counter(), []
    async for token in make_complete(chat, lambda: today)(request_of(item), numbered):
        if not parts:
            row["ttftMs"] = elapsed_ms(start)
        parts.append(token)
    row.update(
        ms=elapsed_ms(start), rateLimited=metrics.rate_limited, tokens=[metrics.tokens_in, metrics.tokens_out]
    )
    answer = "".join(parts)
    wrong = [day._asdict() for day in wrong_days(answer, item["question"], numbered, today)]
    error = None if answer.strip() else "EmptyAnswer"
    return {**row, "answer": answer, "canned": False, "error": error, "wrongDays": wrong}
