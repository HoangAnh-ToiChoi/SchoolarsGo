"""Chép học bổng từ JSONL (cùng file của `prepare`) vào bảng scholarships của Postgres local.

Upsert theo id nên chạy lại không nhân đôi. Bản ghi đã đóng vẫn chép (is_active, deadline đi theo),
nhánh SQL tự lọc "còn mở" lúc tra.
"""

from datetime import datetime
from typing import Any, Protocol

from psycopg.types.json import Jsonb

from chatbot.data.open_filter import to_vn_date
from chatbot.data.scope_filter import is_scholarship
from chatbot.schemas.data import ScholarshipRow

SYNC_KEY = "scholarshipsSyncedAt"
# Chỉ cột công khai: bỏ admin_locked_at (thông tin quản trị nội bộ)
COLUMNS = (
    "id", "slug", "title", "provider", "country", "university", "degree", "field_of_study", "amount",
    "currency", "coverage", "deadline", "intake", "language", "min_gpa", "min_ielts", "summary",
    "eligibility", "requirements", "benefits", "application_url", "source_url", "is_active", "updated_at",
    "key_info", "public_url", "deadlines", "deadline_checked_at",
)  # fmt: skip
UPSERT_SQL = (
    f"INSERT INTO scholarships ({', '.join(COLUMNS)}) VALUES ({', '.join(['%s'] * len(COLUMNS))}) "
    "ON CONFLICT (id) DO UPDATE SET "
    + ", ".join(f"{column} = EXCLUDED.{column}" for column in COLUMNS if column != "id")
    + ", synced_at = now()"
)
# Bài không phải học bổng chép từ lần trước thì gỡ, để nhánh SQL không trả chúng
DELETE_SQL = "DELETE FROM scholarships WHERE id = ANY(%s)"
STATE_SQL = (
    "INSERT INTO sync_state (key, value) VALUES (%s, %s) "
    "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()"
)


class Cursor(Protocol):
    def executemany(self, query: str, params_seq: list[tuple]) -> object: ...
    def execute(self, query: str, params: tuple) -> object: ...


def row_params(row: ScholarshipRow) -> tuple[Any, ...]:
    values = row.model_dump(include=set(COLUMNS))
    # Cột deadline là timestamp không múi giờ = ngày lịch VN: đổi trước, Postgres sẽ bỏ qua múi giờ nếu có
    values["deadline"] = to_vn_date(row.deadline) if row.deadline else None
    if values["deadlines"] is not None:
        values["deadlines"] = Jsonb(values["deadlines"])
    return tuple(values[column] for column in COLUMNS)


def _instant(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def watermark(rows: list[ScholarshipRow]) -> str | None:
    # Mốc updated_at mới nhất đã chép: lần sau route nội bộ chỉ cần kéo bản ghi mới hơn mốc này
    # So theo thời điểm, không theo chuỗi: "…Z" và "…+00:00" cùng một mốc
    return max((row.updated_at for row in rows), key=_instant, default=None)


def sync_rows(cursor: Cursor, rows: list[ScholarshipRow]) -> int:
    if not rows:
        return 0
    kept = [row for row in rows if is_scholarship(row)]
    dropped = [row.id for row in rows if not is_scholarship(row)]
    if kept:
        cursor.executemany(UPSERT_SQL, [row_params(row) for row in kept])
    if dropped:
        cursor.execute(DELETE_SQL, (dropped,))
    cursor.execute(STATE_SQL, (SYNC_KEY, watermark(rows)))
    return len(kept)
