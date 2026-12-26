"""`syncDb --source api`: kéo học bổng thay đổi qua route nội bộ Express → Postgres local + chunk + Qdrant.

Mỗi trang: ghi bản chép JSONL (nguồn của `prepare`) rồi một giao dịch Postgres (upsert + mốc). Mốc chỉ tiến
khi trang đã ghi xong, nên ngắt giữa chừng thì chạy lại tiếp từ trang cuối thành công; trang làm lại cũng
không sao vì upsert theo id. Sau đó dựng lại chunk từ toàn bộ bản chép, so hash với vectors.parquet để biết
chunk nào cần encode; chỉ encode khi có cờ (bge-m3 nặng, chạy khi máy rảnh).
"""

import logging
import os
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Protocol

from qdrant_client import QdrantClient

from chatbot.data.changes_client import ChangesClient, NextCursor, SyncError
from chatbot.data.export_reader import read_rows
from chatbot.data.load import load_index
from chatbot.data.open_filter import vn_today
from chatbot.data.prepare import prepare, write_chunks, write_report
from chatbot.data.sync_db import DELETE_SQL, STATE_SQL, SYNC_KEY, sync_rows
from chatbot.data.vectors import encode_chunks, read_vectors, text_hash
from chatbot.retrieval.encoder import Encoder
from chatbot.retrieval.qdrant_store import COLLECTION, delete_sources
from chatbot.schemas.data import Chunk, ScholarshipRow

logger = logging.getLogger("scholarsgo.chatbot")

CURSOR_KEY = "scholarshipsApiCursor"
STATE_SELECT = "SELECT value FROM sync_state WHERE key = %s"


class SyncStore(Protocol):
    def load_state(self, key: str) -> str | None: ...
    def save_page(self, rows: list[ScholarshipRow], cursor: NextCursor | None) -> None: ...
    def delete(self, ids: list[str]) -> None: ...


class PostgresStore:
    def __init__(self, connection) -> None:
        # autocommit + transaction() mỗi trang: lỗi ở trang sau không cuốn mất các trang đã xong
        connection.autocommit = True
        self.connection = connection

    def load_state(self, key: str) -> str | None:
        row = self.connection.execute(STATE_SELECT, (key,)).fetchone()
        return row[0] if row else None

    def save_page(self, rows: list[ScholarshipRow], cursor: NextCursor | None) -> None:
        with self.connection.transaction(), self.connection.cursor() as db:
            sync_rows(db, rows)
            if cursor:
                db.execute(STATE_SQL, (CURSOR_KEY, cursor.model_dump_json()))

    def delete(self, ids: list[str]) -> None:
        with self.connection.transaction(), self.connection.cursor() as db:
            db.execute(DELETE_SQL, (ids,))


@dataclass
class PullResult:
    rows: list[ScholarshipRow]
    pages: int = 0
    changed: int = 0
    skipped: int = 0
    absent: tuple[str, ...] = ()


def read_mirror(path: Path) -> dict[str, ScholarshipRow]:
    return {row.id: row for row in read_rows(path)} if path.exists() else {}


def write_mirror(path: Path, rows: dict[str, ScholarshipRow]) -> None:
    # Ghi file tạm rồi đổi tên: ngắt giữa chừng không để lại JSONL nửa vời
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    lines = [ScholarshipRow.model_validate(rows[key].model_dump()).model_dump_json() for key in sorted(rows)]
    temp.write_text("".join(f"{line}\n" for line in lines), encoding="utf-8")
    os.replace(temp, path)


def start_cursor(store: SyncStore, has_mirror: bool, full: bool) -> NextCursor | None:
    # Chưa có bản chép thì phải kéo từ đầu, không thì prepare chỉ thấy vài học bổng vừa đổi
    if full or not has_mirror:
        return None
    saved = store.load_state(CURSOR_KEY)
    if saved:
        return NextCursor.model_validate_json(saved)
    # Lần đầu sau khi đã chép bằng file export: tiếp từ mốc updated_at của lần đó
    watermark = store.load_state(SYNC_KEY)
    return NextCursor(since=watermark) if watermark else None


def _instant(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _page_end(rows: list[ScholarshipRow], fallback: NextCursor | None) -> NextCursor | None:
    # Trang cuối không có `next`: mốc = updated_at lớn nhất (tới giây). Lần sau route trả lại bản ghi trong
    # cùng giây đó (updated_at > mốc theo micro giây), upsert lại là vô hại; không bỏ sót bản ghi nào
    if not rows:
        return fallback
    return NextCursor(since=max((row.updated_at for row in rows), key=_instant))


def pull_changes(
    client: ChangesClient, store: SyncStore, mirror_path: Path, full: bool = False
) -> PullResult:
    mirror = read_mirror(mirror_path)
    cursor = start_cursor(store, bool(mirror), full)
    result = PullResult(rows=[])
    seen: set[str] = set()
    while True:
        page = client.fetch(cursor)
        if page.next is not None and page.next == cursor:
            raise SyncError("Con trỏ trang không tiến: dừng để không lặp vô hạn")
        rows = [ScholarshipRow.model_validate(item.model_dump()) for item in page.items]
        mirror.update((row.id, row) for row in rows)
        seen.update(row.id for row in rows)
        next_cursor = page.next or _page_end(rows, cursor)
        if rows:
            write_mirror(mirror_path, mirror)
        store.save_page(rows, next_cursor if next_cursor != cursor else None)
        cursor = next_cursor
        result.pages += 1
        result.changed += len(rows)
        result.skipped += page.skipped
        if page.next is None:
            break
    if full and result.skipped:
        logger.warning(
            "Bỏ qua bước gỡ học bổng đã xóa: có %d item hỏng, không chắc chúng đã bị xóa", result.skipped
        )
    elif full:
        # Route không báo học bổng bị xóa hẳn: kéo trọn (--full) rồi gỡ id có ở local mà vắng ở Express
        result.absent = tuple(sorted(set(mirror) - seen))
        if result.absent:
            store.delete(list(result.absent))
            for scholarship_id in result.absent:
                del mirror[scholarship_id]
            write_mirror(mirror_path, mirror)
    result.rows = list(mirror.values())
    return result


@dataclass(frozen=True)
class IndexPaths:
    chunks: Path
    report: Path
    vectors: Path
    handbook: Path | None


@dataclass
class IndexResult:
    chunks: list[Chunk]
    pending: list[str]
    removed: list[str]
    encoded: int | None = None


def pending_chunks(chunks: list[Chunk], vectors_path: Path) -> list[str]:
    # Dùng lại cơ chế hash của encode: chunk chưa có vector hoặc vector của nội dung cũ
    vectors = read_vectors(vectors_path)
    return [c.chunkId for c in chunks if vectors.get(c.chunkId, {}).get("textHash") != text_hash(c.text)]


def refresh_index(
    pulled: PullResult,
    qdrant: QdrantClient,
    paths: IndexPaths,
    encoder: Encoder | None = None,
) -> IndexResult:
    chunks, report = prepare(pulled.rows, paths.handbook, vn_today())
    write_chunks(paths.chunks, chunks)
    write_report(paths.report, report)
    # Đóng (is_active false / quá hạn), trùng, không phải học bổng, bị xóa: gỡ ngay, không cần encode
    removed = sorted({*report.remove_ids, *pulled.absent})
    if removed and qdrant.collection_exists(COLLECTION):
        delete_sources(qdrant, removed, handbook=False)
    result = IndexResult(chunks=chunks, pending=pending_chunks(chunks, paths.vectors), removed=removed)
    if encoder is not None:
        result.encoded = encode_chunks(chunks, encoder, paths.vectors)
        load_index(qdrant, chunks, paths.vectors, paths.report)
        result.pending = []
    return result
