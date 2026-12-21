"""JSONL học bổng + cẩm nang → chunk (parquet) + báo cáo. Lệnh: python -m chatbot.cli prepare."""

import json
from datetime import date
from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq
from pydantic import BaseModel

from chatbot.data.chunk import handbook_chunks, key_info_chunk, scholarship_chunks
from chatbot.data.clean import CLEAN_VERSION, clean_scholarship, dedupe
from chatbot.data.open_filter import is_open
from chatbot.data.scope_filter import is_scholarship
from chatbot.schemas.data import Chunk, ScholarshipRow


class PrepareReport(BaseModel):
    cleanVersion: int = CLEAN_VERSION
    today: str
    total: int
    indexed: int
    chunks: int
    closedIds: list[str]
    needsReviewIds: list[str]
    duplicateIds: list[str]
    notScholarshipIds: list[str] = []

    @property
    def remove_ids(self) -> list[str]:
        # Gỡ hẳn khỏi chỉ mục. Học bổng needs_review vẫn còn chunk "Thông tin chính" nên không nằm ở đây
        return sorted({*self.closedIds, *self.duplicateIds, *self.notScholarshipIds})


def prepare(
    rows: list[ScholarshipRow], handbook_dir: Path | None, today: date
) -> tuple[list[Chunk], PrepareReport]:
    open_rows = [row for row in rows if is_open(row, today) and is_scholarship(row)]
    cleaned = [clean_scholarship(row) for row in open_rows]
    reviewable = [item for item in cleaned if not item.needsReview]
    kept, duplicates = dedupe(reviewable)
    needs_review = [item for item in cleaned if item.needsReview]
    chunks = []
    # Học bổng cần duyệt chỉ có chunk "Thông tin chính" (từ cột có cấu trúc), chưa nạp phần chữ cào về
    for item in sorted(kept + needs_review, key=lambda x: x.row.id):
        chunks.append(key_info_chunk(item))
        chunks.extend([] if item.needsReview else scholarship_chunks(item))
    if handbook_dir:
        for path in sorted(handbook_dir.glob("*.md")):
            chunks.extend(handbook_chunks(path, path.read_text(encoding="utf-8")))
    report = PrepareReport(
        today=today.isoformat(),
        total=len(rows),
        indexed=len(kept) + len(needs_review),
        chunks=len(chunks),
        closedIds=sorted(row.id for row in rows if not is_open(row, today)),
        needsReviewIds=sorted(item.row.id for item in needs_review),
        duplicateIds=sorted(item.row.id for item in duplicates),
        notScholarshipIds=sorted(row.id for row in rows if is_open(row, today) and not is_scholarship(row)),
    )
    return chunks, report


def write_chunks(path: Path, chunks: list[Chunk]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    table = pa.Table.from_pylist([chunk.model_dump() for chunk in chunks])
    pq.write_table(table, path)


def read_chunks(path: Path) -> list[Chunk]:
    return [Chunk.model_validate(row) for row in pq.read_table(path).to_pylist()]


def write_report(path: Path, report: PrepareReport) -> None:
    content = {**report.model_dump(), "removeScholarshipIds": report.remove_ids}
    path.write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
