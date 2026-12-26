"""Đọc bảng scholarships cho MCP server. Mỗi câu mở một kết nối riêng vì các lượt chạy ở nhiều luồng."""

from collections.abc import Callable
from datetime import date

import psycopg
from psycopg.rows import dict_row

from chatbot.data.open_filter import OPEN_SQL
from chatbot.retrieval.deadlines import FACT_COLUMNS

CARD_COLUMNS = (
    "title", "provider", "country", "degree", "min_gpa", "min_ielts", "public_url", "application_url",
    "updated_at", *FACT_COLUMNS,
)  # fmt: skip
PROSE_COLUMNS = ("summary", "eligibility", "requirements", "benefits")
CARD_SELECT = f"SELECT id::text AS id, {', '.join(CARD_COLUMNS)}"
# Chữ gửi đi chấm mức hợp ngành, cùng với tiêu đề
RANK_COLUMNS = ("summary", "field_of_study")
DETAIL_SELECT = f"{CARD_SELECT}, {', '.join(PROSE_COLUMNS)}"


class Store:
    def __init__(self, connect: Callable[[], psycopg.Connection]) -> None:
        self._connect = connect

    def _rows(self, query: str, params: list) -> list[dict]:
        with self._connect() as connection, connection.cursor(row_factory=dict_row) as cursor:
            return cursor.execute(query, params).fetchall()

    def open_rows(self, today: date, columns: tuple[str, ...] = ()) -> list[dict]:
        """Vài trăm dòng: đọc hết rồi lọc ở Python, vì trạng thái hạn (`facts_of`) không tính bằng SQL."""
        select = ", ".join((CARD_SELECT, *columns))
        return self._rows(f"{select} FROM scholarships WHERE {OPEN_SQL}", [today])

    def enabled_rows(self) -> list[dict]:
        """Mọi bản không bị tắt, kể cả đã quá hạn: hỏi đích danh thì vẫn xem được."""
        return self._rows(f"{CARD_SELECT} FROM scholarships WHERE is_active", [])

    def enabled_row(self, scholarship_id: str) -> dict | None:
        # id::text: id lạ (không phải uuid) thì không thấy, không làm lỗi câu SQL
        query = f"{DETAIL_SELECT} FROM scholarships WHERE is_active AND id::text = %s"
        return next(iter(self._rows(query, [scholarship_id])), None)
