"""chunks.parquet + vectors.parquet (+ báo cáo prepare) → Qdrant."""

import json
from pathlib import Path

from qdrant_client import QdrantClient

from chatbot.data.vectors import read_vectors, text_hash
from chatbot.retrieval.encoder import Encoded
from chatbot.retrieval.qdrant_store import delete_sources, ensure_collection, upsert_chunks
from chatbot.schemas.data import Chunk


class StaleVectors(Exception):
    pass


def _encoded(row: dict) -> Encoded:
    sparse = dict(zip(row["sparseIndices"], row["sparseValues"], strict=True))
    return Encoded(dense=list(row["dense"]), sparse=sparse)


def match_vectors(chunks: list[Chunk], vectors: dict[str, dict]) -> list[Encoded]:
    # Thiếu vector hoặc vector của bản chunk cũ (làm sạch đổi) thì dừng: nạp lệch còn tệ hơn không nạp
    stale = [c.chunkId for c in chunks if vectors.get(c.chunkId, {}).get("textHash") != text_hash(c.text)]
    if stale:
        raise StaleVectors(f"{len(stale)} chunk thiếu vector hoặc vector cũ (vd. {stale[0]}): chạy encode")
    encoders = {vectors[c.chunkId]["encoder"] for c in chunks}
    if len(encoders) > 1:
        raise StaleVectors(f"Vector từ nhiều encoder khác nhau: {sorted(encoders)}")
    return [_encoded(vectors[c.chunkId]) for c in chunks]


def removed_ids(report_path: Path | None) -> list[str]:
    if not report_path:
        return []
    return json.loads(report_path.read_text(encoding="utf-8"))["removeScholarshipIds"]


def load_index(
    client: QdrantClient, chunks: list[Chunk], vectors_path: Path, report_path: Path | None
) -> int:
    vectors = match_vectors(chunks, read_vectors(vectors_path))
    ensure_collection(client)
    loaded_ids = {c.scholarshipId for c in chunks if c.scholarshipId}
    has_handbook = any(c.kind == "handbook" for c in chunks)
    delete_sources(client, [*loaded_ids, *removed_ids(report_path)], handbook=has_handbook)
    upsert_chunks(client, chunks, vectors)
    return len(chunks)
