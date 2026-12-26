"""Nhánh RAG live: encode một lô câu → hybrid có lọc metadata (mỗi câu) → gộp RRF ~20 ứng viên
→ bỏ học bổng đã đóng.

Rerank (bge hoặc giữ thứ tự) chạy ở node rag sau bước này, cắt còn 5 đoạn (retrieval/rerank.py).
"""

import asyncio

from qdrant_client import QdrantClient

from chatbot.retrieval.deadlines import LookupFacts, with_facts
from chatbot.retrieval.encoder import Encoder
from chatbot.retrieval.handbook import chunk_doc
from chatbot.retrieval.qdrant_store import CANDIDATES, COLLECTION, search_many
from chatbot.retrieval.question_kind import asks_list
from chatbot.retrieval.regions import countries_of
from chatbot.schemas.chat import ChatRequest, Doc, Filters, Understanding
from chatbot.schemas.data import Chunk

Payload = dict[str, str | list[str]]


def queries_of(message: str, understanding: Understanding) -> list[str]:
    # Câu viết lại thường trùng câu gốc khi không có lịch sử: bỏ trùng để không encode thừa
    texts = (message, understanding.rewrittenVi, understanding.queryEn)
    return list(dict.fromkeys(text.strip() for text in texts if text.strip()))


def payload_filters(filters: Filters) -> Payload:
    # Học bổng "International" / "Any" nhận mọi nước / mọi bậc, giống luật của nhánh SQL
    candidates: Payload = {
        "scholarshipId": filters.scholarshipId or "",
        "country": [*countries_of(filters.country), "International"] if filters.country else "",
        "degree": [filters.degree, "Any"] if filters.degree else "",
    }
    return {key: value for key, value in candidates.items() if value}


def one_each(docs: list[Doc]) -> list[Doc]:
    """Câu tìm danh sách: mỗi học bổng một đoạn đứng trước, để các đoạn được giữ là các học bổng khác nhau."""
    seen: set[str] = set()
    first, rest = [], []
    for doc in docs:
        (rest if doc.scholarshipId in seen else first).append(doc)
        if doc.scholarshipId:
            seen.add(doc.scholarshipId)
    return [*first, *rest]


def search_chunks(
    encoder: Encoder,
    client: QdrantClient,
    queries: list[str],
    filters: Payload,
    limit: int = CANDIDATES,
    collection: str = COLLECTION,
) -> list[Chunk]:
    vectors = encoder.encode(queries)
    found = search_many(client, vectors, filters, limit, collection)
    # Nước / bậc LLM rút ra có thể lệch cách ghi trong dữ liệu: không ra học bổng nào thì nới, chỉ giữ học
    # bổng đang hỏi. Đoạn cẩm nang luôn qua được bộ lọc nước và bậc nên không tính là đã tìm thấy
    relaxed = {key: value for key, value in filters.items() if key == "scholarshipId"}
    if relaxed != filters and not any(chunk.kind == "scholarship" for chunk in found):
        found = search_many(client, vectors, relaxed, limit, collection)
    return found


def make_search_rag(
    encoder: Encoder,
    client: QdrantClient,
    lookup_facts: LookupFacts,
    limit: int = CANDIDATES,
    collection: str = COLLECTION,
):
    async def search_rag(request: ChatRequest, understanding: Understanding) -> list[Doc]:
        queries = queries_of(request.message, understanding)
        filters = payload_filters(understanding.filters)
        # bge-m3 và Qdrant client đều đồng bộ: chạy ở thread riêng để SSE không đứng
        chunks = await asyncio.to_thread(search_chunks, encoder, client, queries, filters, limit, collection)
        docs = await asyncio.to_thread(with_facts, [chunk_doc(chunk) for chunk in chunks], lookup_facts)
        return one_each(docs) if asks_list(understanding) else docs

    return search_rag
