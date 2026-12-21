"""Nhánh SQL: hàm tra cố định trên bản chép scholarships ở Postgres local. LLM chỉ đưa tham số (filters).

Luật "còn mở" dùng OPEN_SQL của data/open_filter.py; văn bản kết quả dựng bằng key_info_text như chunk
"Thông tin chính", để câu trả lời từ SQL và từ RAG đọc giống nhau.
"""

import asyncio
from collections.abc import Callable
from datetime import date

import psycopg
from psycopg.rows import dict_row

from chatbot.data.key_info import key_info_text
from chatbot.data.open_filter import OPEN_SQL, vn_today
from chatbot.schemas.chat import Doc, Filters, Understanding
from chatbot.schemas.data import ScholarshipRow

Connect = Callable[[], psycopg.Connection]
SEARCH_LIMIT = 5
KEY_COLUMNS = (
    "id", "slug", "title", "provider", "country", "university", "degree", "field_of_study", "amount",
    "currency", "coverage", "deadline", "intake", "language", "min_gpa", "min_ielts", "source_url",
    "is_active", "updated_at",
)  # fmt: skip
# Cột chữ ghép thêm sau "Thông tin chính" theo từng hàm
EXTRA_COLUMNS = {
    "deadline_of": (),
    "amount_of": ("benefits",),
    "requirements_of": ("eligibility", "requirements"),
    "search_scholarships": ("summary",),
}
EXTRA_LABELS = {
    "benefits": "Quyền lợi",
    "eligibility": "Điều kiện",
    "requirements": "Hồ sơ",
    "summary": "Tóm tắt",
}
MAX_EXTRA_CHARS = 600
# Học bổng "International" / "Any" nhận mọi nước / mọi bậc nên luôn khớp
FILTER_SQL = {
    "country": "(lower(country) = lower(%s) OR country = 'International')",
    "degree": "(degree = %s OR degree = 'Any')",
    "deadlineAfter": "deadline::date >= %s",
    "maxIelts": "(min_ielts IS NULL OR min_ielts <= %s)",
    "maxGpa": "(min_gpa IS NULL OR min_gpa <= %s)",
}
TOOL_WORDS = (
    ("amount_of", ("số tiền", "bao nhiêu tiền", "giá trị", "trị giá", "amount", "tài trợ bao nhiêu")),
    ("deadline_of", ("hạn", "deadline")),
)


def _select(tool: str) -> str:
    return f"SELECT {', '.join(KEY_COLUMNS + EXTRA_COLUMNS[tool])} FROM scholarships"


def by_id_query(tool: str, scholarship_id: str, today: date) -> tuple[str, list]:
    # id::text: scholarshipId lạ (không phải uuid) thì không thấy, không làm lỗi câu SQL
    return f"{_select(tool)} WHERE id::text = %s AND {OPEN_SQL} LIMIT 1", [scholarship_id, today]


def search_query(filters: Filters, today: date, limit: int = SEARCH_LIMIT) -> tuple[str, list]:
    conditions, params = [OPEN_SQL], [today]
    for field, condition in FILTER_SQL.items():
        value = getattr(filters, field)
        if value is not None and value != "":
            conditions.append(condition)
            params.append(value)
    where = " AND ".join(conditions)
    sql = f"{_select('search_scholarships')} WHERE {where} ORDER BY deadline ASC NULLS LAST, title LIMIT %s"
    return sql, [*params, limit]


def choose_tool(understanding: Understanding) -> str:
    if not understanding.filters.scholarshipId:
        return "search_scholarships"
    text = f"{understanding.rewrittenVi} {understanding.queryEn}".lower()
    for tool, words in TOOL_WORDS:
        if any(word in text for word in words):
            return tool
    return "requirements_of"


def _row(record: dict) -> ScholarshipRow:
    deadline = record["deadline"]
    return ScholarshipRow.model_validate(
        {
            **{key: record[key] for key in KEY_COLUMNS},
            "id": str(record["id"]),
            "deadline": deadline.date().isoformat() if deadline else None,
            "updated_at": record["updated_at"].isoformat(),
        }
    )


def to_doc(record: dict, tool: str) -> Doc:
    row = _row(record)
    parts = [key_info_text(row, row.title)]
    for column in EXTRA_COLUMNS[tool]:
        if record.get(column):
            parts.append(f"{EXTRA_LABELS[column]}: {record[column][:MAX_EXTRA_CHARS]}")
    return Doc(
        id=f"sql:{row.id}#{tool}",
        title=row.title,
        url=f"/scholarships/{row.slug or row.id}",
        updatedAt=row.updated_at,
        kind="scholarship",
        text="\n".join(parts),
        scholarshipId=row.id,
    )


def run_tool(connect: Connect, understanding: Understanding, today: date) -> list[Doc]:
    tool = choose_tool(understanding)
    filters = understanding.filters
    if tool == "search_scholarships":
        sql, params = search_query(filters, today)
    else:
        sql, params = by_id_query(tool, filters.scholarshipId, today)
    with connect() as connection, connection.cursor(row_factory=dict_row) as cursor:
        records = cursor.execute(sql, params).fetchall()
    return [to_doc(record, tool) for record in records]


def make_search_sql(connect: Connect, today: Callable[[], date] = vn_today):
    async def search_sql(understanding: Understanding) -> list[Doc]:
        # psycopg bản đồng bộ: chạy ở thread riêng để không chặn vòng lặp sự kiện (SSE, hàng đợi)
        return await asyncio.to_thread(run_tool, connect, understanding, today())

    return search_sql
