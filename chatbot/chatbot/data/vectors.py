"""chunks.parquet → vectors.parquet.

Chạy tiếp được sau khi bị ngắt (Colab): bỏ qua chunk đã encode đúng nội dung và đúng encoder.
"""

import hashlib
from collections.abc import Callable
from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq

from chatbot.retrieval.encoder import Encoded, Encoder
from chatbot.schemas.data import Chunk

SCHEMA = pa.schema(
    [
        ("chunkId", pa.string()),
        ("textHash", pa.string()),
        ("encoder", pa.string()),
        ("dense", pa.list_(pa.float32())),
        ("sparseIndices", pa.list_(pa.int64())),
        ("sparseValues", pa.list_(pa.float32())),
    ]
)


def text_hash(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def read_vectors(path: Path) -> dict[str, dict]:
    if not path.exists():
        return {}
    return {row["chunkId"]: row for row in pq.read_table(path).to_pylist()}


def vector_columns(encoded: Encoded) -> dict:
    indices = sorted(encoded.sparse)
    return {
        "dense": encoded.dense,
        "sparseIndices": indices,
        "sparseValues": [encoded.sparse[index] for index in indices],
    }


def to_encoded(row: dict) -> Encoded:
    sparse = dict(zip(row["sparseIndices"], row["sparseValues"], strict=True))
    return Encoded(dense=list(row["dense"]), sparse=sparse)


def _row(chunk: Chunk, encoded: Encoded, encoder: str) -> dict:
    identity = {"chunkId": chunk.chunkId, "textHash": text_hash(chunk.text), "encoder": encoder}
    return {**identity, **vector_columns(encoded)}


def _write(path: Path, rows: dict[str, dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pq.write_table(pa.Table.from_pylist(list(rows.values()), schema=SCHEMA), path)


def encode_chunks(
    chunks: list[Chunk],
    encoder: Encoder,
    out: Path,
    batch_size: int = 64,
    on_batch: Callable[[int, int], None] = lambda done, total: None,
) -> int:
    """Trả về số chunk vừa encode. Ghi file sau mỗi lô để mất phiên Colab chỉ mất một lô."""
    current = {chunk.chunkId for chunk in chunks}
    rows = {key: row for key, row in read_vectors(out).items() if key in current}
    todo = [
        chunk
        for chunk in chunks
        if rows.get(chunk.chunkId, {}).get("textHash") != text_hash(chunk.text)
        or rows[chunk.chunkId]["encoder"] != encoder.name
    ]
    for start in range(0, len(todo), batch_size):
        batch = todo[start : start + batch_size]
        for chunk, encoded in zip(batch, encoder.encode([c.text for c in batch]), strict=True):
            rows[chunk.chunkId] = _row(chunk, encoded, encoder.name)
        _write(out, rows)
        on_batch(start + len(batch), len(todo))
    if not todo:
        _write(out, rows)
    return len(todo)


def compare_vectors(a: dict[str, dict], b: dict[str, dict]) -> tuple[int, float]:
    """Laptop vs Colab: trả về (số chunk chung, độ lệch lớn nhất 1 - cosine). Kế hoạch T8 đòi < 1e-3."""
    common = sorted(a.keys() & b.keys())
    worst = 0.0
    for key in common:
        cosine = sum(x * y for x, y in zip(a[key]["dense"], b[key]["dense"], strict=True))
        worst = max(worst, 1.0 - cosine)
    return len(common), worst
