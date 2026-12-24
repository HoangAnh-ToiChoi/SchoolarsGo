"""Collection Qdrant: vector `dense` (1024, cosine) + `sparse` (bge-m3), truy vấn hybrid gộp RRF."""

import uuid
from collections.abc import Iterable

from qdrant_client import QdrantClient, models

from chatbot.config.settings import COLLECTION
from chatbot.retrieval.encoder import DENSE_SIZE, Encoded
from chatbot.retrieval.fusion import RRF_K, rrf_fuse
from chatbot.schemas.data import DEGREE_SEPARATOR, Chunk

PAYLOAD_INDEXES = ("country", "degree", "kind", "scholarshipId")
# Trường chỉ đoạn học bổng mới có
SCHOLARSHIP_ONLY = ("country", "degree")
CANDIDATES = 20
UPSERT_BATCH = 256


def point_id(chunk_id: str) -> str:
    # Qdrant chỉ nhận số hoặc UUID làm id: UUID5 từ chunkId nên nạp lại cùng chunk thì ghi đè
    return str(uuid.uuid5(uuid.NAMESPACE_URL, chunk_id))


def ensure_collection(client: QdrantClient, name: str = COLLECTION) -> None:
    if client.collection_exists(name):
        return
    client.create_collection(
        collection_name=name,
        vectors_config={"dense": models.VectorParams(size=DENSE_SIZE, distance=models.Distance.COSINE)},
        sparse_vectors_config={"sparse": models.SparseVectorParams()},
    )
    for field in PAYLOAD_INDEXES:
        client.create_payload_index(name, field_name=field, field_schema=models.PayloadSchemaType.KEYWORD)


def _sparse(encoded: Encoded) -> models.SparseVector:
    indices = sorted(encoded.sparse)
    return models.SparseVector(indices=indices, values=[encoded.sparse[i] for i in indices])


def _payload(chunk: Chunk) -> dict:
    # Học bổng cho nhiều bậc ("Bachelor, Master"): Qdrant khớp từng phần tử khi payload là danh sách
    degrees = (chunk.degree or "").split(DEGREE_SEPARATOR)
    return {**chunk.model_dump(), "degree": degrees if len(degrees) > 1 else chunk.degree}


def chunk_of(payload: dict) -> Chunk:
    degree = payload.get("degree")
    joined = DEGREE_SEPARATOR.join(degree) if isinstance(degree, list) else degree
    return Chunk.model_validate({**payload, "degree": joined})


def delete_sources(
    client: QdrantClient, scholarship_ids: Iterable[str], handbook: bool, name: str = COLLECTION
) -> None:
    """Gỡ chunk cũ trước khi nạp: học bổng đổi nội dung / đã đóng, toàn bộ cẩm nang khi nạp lại cẩm nang."""
    conditions: list[models.Condition] = []
    ids = sorted(set(scholarship_ids))
    if ids:
        conditions.append(models.FieldCondition(key="scholarshipId", match=models.MatchAny(any=ids)))
    if handbook:
        conditions.append(models.FieldCondition(key="kind", match=models.MatchValue(value="handbook")))
    if conditions:
        selector = models.FilterSelector(filter=models.Filter(should=conditions))
        client.delete(collection_name=name, points_selector=selector)


def upsert_chunks(
    client: QdrantClient, chunks: list[Chunk], vectors: list[Encoded], name: str = COLLECTION
) -> None:
    points = [
        models.PointStruct(
            id=point_id(chunk.chunkId),
            vector={"dense": encoded.dense, "sparse": _sparse(encoded)},
            payload=_payload(chunk),
        )
        for chunk, encoded in zip(chunks, vectors, strict=True)
    ]
    for start in range(0, len(points), UPSERT_BATCH):
        client.upsert(collection_name=name, points=points[start : start + UPSERT_BATCH])


def _match(value: str | list[str]) -> models.Match:
    # Danh sách = khớp một trong các giá trị (ví dụ bậc "Master" hoặc "Any")
    return models.MatchAny(any=value) if isinstance(value, list) else models.MatchValue(value=value)


def build_filter(filters: dict[str, str | list[str]]) -> models.Filter | None:
    """Nước và bậc học chỉ lọc đoạn học bổng. Đoạn cẩm nang không mang hai trường này: bắt nó khớp thì câu
    "xin visa du học Nhật cần gì" chỉ còn tìm trong học bổng Nhật, không bao giờ thấy bài cẩm nang về visa."""
    conditions = {
        key: models.FieldCondition(key=key, match=_match(value))
        for key, value in sorted(filters.items())
        if key in PAYLOAD_INDEXES and value
    }
    scoped = [condition for key, condition in conditions.items() if key in SCHOLARSHIP_ONLY]
    always: list[models.Condition] = [
        condition for key, condition in conditions.items() if key not in SCHOLARSHIP_ONLY
    ]
    if scoped:
        handbook = models.FieldCondition(key="kind", match=models.MatchValue(value="handbook"))
        always.append(models.Filter(should=[handbook, models.Filter(must=scoped)]))
    return models.Filter(must=always) if always else None


def hybrid_search_scored(
    client: QdrantClient,
    query: Encoded,
    filters: dict[str, str] | None = None,
    limit: int = 5,
    candidates: int = CANDIDATES,
    name: str = COLLECTION,
) -> list[tuple[Chunk, float]]:
    """Lọc metadata → dense + sparse, mỗi nhánh `candidates` ứng viên → gộp RRF (k = 60). Điểm là điểm RRF."""
    query_filter = build_filter(filters or {})
    result = client.query_points(
        collection_name=name,
        prefetch=[
            models.Prefetch(query=query.dense, using="dense", limit=candidates, filter=query_filter),
            models.Prefetch(query=_sparse(query), using="sparse", limit=candidates, filter=query_filter),
        ],
        query=models.RrfQuery(rrf=models.Rrf(k=RRF_K)),
        limit=limit,
        with_payload=True,
    )
    return [(chunk_of(point.payload), point.score) for point in result.points]


def hybrid_search(
    client: QdrantClient,
    query: Encoded,
    filters: dict[str, str] | None = None,
    limit: int = 5,
    name: str = COLLECTION,
) -> list[Chunk]:
    return [chunk for chunk, _ in hybrid_search_scored(client, query, filters, limit, name=name)]


def search_many(
    client: QdrantClient,
    queries: list[Encoded],
    filters: dict[str, str] | None = None,
    limit: int = 5,
    name: str = COLLECTION,
) -> list[Chunk]:
    """Truy bằng nhiều câu (câu gốc, rewrittenVi, queryEn) rồi gộp RRF lần nữa ở phía code."""
    found: dict[str, Chunk] = {}
    rankings = []
    for query in queries:
        chunks = hybrid_search(client, query, filters, limit=CANDIDATES, name=name)
        found.update((chunk.chunkId, chunk) for chunk in chunks)
        rankings.append([chunk.chunkId for chunk in chunks])
    return [found[chunk_id] for chunk_id in rrf_fuse(rankings)[:limit]]
