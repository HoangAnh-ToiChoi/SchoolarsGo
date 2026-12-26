"""Câu truy vấn thử encode sẵn: laptop không tải bge-m3, nên câu hỏi cũng encode trên Colab rồi kéo về."""

from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq

from chatbot.data.vectors import to_encoded, vector_columns
from chatbot.retrieval.encoder import Encoded, Encoder

SCHEMA = pa.schema(
    [
        ("query", pa.string()),
        ("encoder", pa.string()),
        ("dense", pa.list_(pa.float32())),
        ("sparseIndices", pa.list_(pa.int64())),
        ("sparseValues", pa.list_(pa.float32())),
    ]
)


def read_query_lines(path: Path) -> list[str]:
    # Dòng trống và dòng bắt đầu bằng # là ghi chú
    lines = (line.strip() for line in path.read_text(encoding="utf-8").splitlines())
    return [line for line in lines if line and not line.startswith("#")]


def encode_queries(queries: list[str], encoder: Encoder, out: Path) -> None:
    rows = [
        {"query": query, "encoder": encoder.name, **vector_columns(encoded)}
        for query, encoded in zip(queries, encoder.encode(queries), strict=True)
    ]
    out.parent.mkdir(parents=True, exist_ok=True)
    pq.write_table(pa.Table.from_pylist(rows, schema=SCHEMA), out)


def read_queries(path: Path) -> list[tuple[str, str, Encoded]]:
    return [(row["query"], row["encoder"], to_encoded(row)) for row in pq.read_table(path).to_pylist()]
