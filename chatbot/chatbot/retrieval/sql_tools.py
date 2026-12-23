"""Nhánh SQL: hàm tra cố định trên bản chép scholarships ở Postgres local. LLM chỉ đưa tham số (filters).

Luật "còn mở" dùng OPEN_SQL của data/open_filter.py; văn bản kết quả dựng bằng key_info_text như chunk
"Thông tin chính", để câu trả lời từ SQL và từ RAG đọc giống nhau.
"""

import asyncio
from collections.abc import Callable
from datetime import date
from typing import NamedTuple

import psycopg
from psycopg.rows import dict_row

from chatbot.data.chunk import card_url
from chatbot.data.key_info import key_info_text
from chatbot.data.open_filter import EXPIRED_SQL, OPEN_SQL, vn_today
from chatbot.retrieval.deadlines import facts_of
from chatbot.retrieval.focus import asks_list, has_filters
from chatbot.retrieval.name_match import find_names
from chatbot.retrieval.programs import asks_programs, programs_of
from chatbot.retrieval.regions import countries_of
from chatbot.schemas.chat import Doc, Filters, Understanding
from chatbot.schemas.data import DEGREE_SEPARATOR, ScholarshipRow

Connect = Callable[[], psycopg.Connection]
# Câu tìm danh sách trả nhiều hơn câu gọi tên. Từ bản ghi thứ sáu chỉ kèm "Thông tin chính" cho prompt gọn
NAMED_LIMIT = 5
LIST_LIMIT = 10
KEY_COLUMNS = (
    "id", "slug", "title", "provider", "country", "university", "degree", "field_of_study", "amount",
    "currency", "coverage", "deadline", "intake", "language", "min_gpa", "min_ielts", "source_url",
    "is_active", "updated_at", "key_info", "public_url",
    # Cần cho facts_of, không vào ScholarshipRow
    "deadlines", "deadline_checked_at",
)  # fmt: skip
# Cột chữ ghép thêm sau "Thông tin chính" theo từng hàm
EXTRA_COLUMNS = {
    "deadline_of": (),
    "amount_of": ("benefits",),
    "requirements_of": ("eligibility", "requirements"),
    "search_scholarships": ("summary", "eligibility", "requirements", "benefits"),
}
EXTRA_LABELS = {
    "benefits": "Quyền lợi",
    "eligibility": "Điều kiện",
    "requirements": "Hồ sơ",
    "summary": "Tóm tắt",
}
MAX_EXTRA_CHARS = 600
# Hỏi về một, hai học bổng thì đủ chỗ đưa gần trọn điều kiện và quyền lợi
MAX_NAMED_CHARS = 1500
MAX_LONG_RECORDS = 2
FACT_ONLY = ("deadlines", "deadline_checked_at")
EXPIRED_LABEL = "Hạn nộp: ĐÃ HẾT HẠN, không còn nhận hồ sơ. Hạn cũ là "
# Học bổng "International" / "Any" nhận mọi nước / mọi bậc nên luôn khớp
FILTER_SQL = {
    "country": "(lower(country) = ANY(%s) OR country = 'International')",
    "degree": f"(%s = ANY(string_to_array(degree, '{DEGREE_SEPARATOR}')) OR degree = 'Any')",
    "deadlineAfter": "deadline::date >= %s",
    "deadlineBefore": "deadline::date <= %s",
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


def _places(country: str) -> list[str]:
    return [name.lower() for name in countries_of(country)]


def search_query(
    filters: Filters, today: date, limit: int = LIST_LIMIT, within: list[str] | None = None
) -> tuple[str, list]:
    """`within`: chỉ tìm trong các id này (học bổng cùng một tên chung)."""
    conditions, params = [OPEN_SQL], [today]
    if within:
        conditions.append("id::text = ANY(%s)")
        params.append(within)
    for field, condition in FILTER_SQL.items():
        value = getattr(filters, field)
        if value is not None and value != "":
            conditions.append(condition)
            params.append(_places(value) if field == "country" else value)
    where, order = " AND ".join(conditions), "deadline ASC NULLS LAST, title"
    if filters.country:
        # Đúng nước được hỏi lên trước: xếp chung theo hạn thì bản "International" chiếm hết chỗ
        order = f"(lower(country) = ANY(%s)) DESC NULLS LAST, {order}"
        params.append(_places(filters.country))
    # count(*) OVER () đếm trước LIMIT: biết còn bao nhiêu học bổng khớp mà không phải truy vấn lần hai
    names = (*KEY_COLUMNS, *EXTRA_COLUMNS["search_scholarships"], "count(*) OVER () AS match_total")
    columns = ", ".join(names)
    sql = f"SELECT {columns} FROM scholarships WHERE {where} ORDER BY {order} LIMIT %s"
    return sql, [*params, limit]


def titles_query(today: date) -> tuple[str, list]:
    return f"SELECT id::text AS id, title, country FROM scholarships WHERE {OPEN_SQL} ORDER BY id", [today]


def expired_titles_query(today: date) -> tuple[str, list]:
    return f"SELECT id::text AS id, title FROM scholarships WHERE {EXPIRED_SQL} ORDER BY id", [today]


def expired_query(scholarship_id: str, today: date) -> tuple[str, list]:
    return f"{_select('deadline_of')} WHERE id::text = %s AND {EXPIRED_SQL}", [scholarship_id, today]


def by_ids_query(ids: list[str], today: date) -> tuple[str, list]:
    where = f"id::text = ANY(%s) AND {OPEN_SQL}"
    return f"{_select('search_scholarships')} WHERE {where} ORDER BY array_position(%s, id::text)", [
        ids,
        today,
        ids,
    ]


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
            **{key: record[key] for key in KEY_COLUMNS if key not in FACT_ONLY},
            "id": str(record["id"]),
            "deadline": deadline.date().isoformat() if deadline else None,
            "updated_at": record["updated_at"].isoformat(),
        }
    )


def to_doc(record: dict, tool: str, today: date) -> Doc:
    row = _row(record)
    parts = [key_info_text(row, row.title)]
    if record.get("expired"):
        # Ghi ngay trên dòng hạn nộp: để ở dòng riêng thì model chỉ đọc ngày rồi bỏ sót trạng thái
        parts = [parts[0].replace("Hạn nộp: ", EXPIRED_LABEL)]
    for column in () if record.get("brief") else EXTRA_COLUMNS[tool]:
        if record.get(column):
            parts.append(f"{EXTRA_LABELS[column]}: {record[column][: record.get('chars', MAX_EXTRA_CHARS)]}")
    return Doc(
        id=f"sql:{row.id}#{tool}",
        title=row.title,
        url=card_url(row),
        updatedAt=row.updated_at,
        kind="scholarship",
        text="\n".join(parts),
        scholarshipId=row.id,
        facts=facts_of(record, today),
        matchTotal=record.get("match_total"),
        named=bool(record.get("named")),
    )


class Asked(NamedTuple):
    """`family`: id các học bổng cùng tên chung ("DAAD") khi câu hỏi không rõ là bản nào."""

    records: list[dict]
    family: list[str]


def find_asked(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> Asked:
    """Học bổng được gọi tên trong câu hỏi. Bỏ qua nước / bậc LLM đoán: tên cụ thể đáng tin hơn bộ lọc."""
    rows = cursor.execute(*titles_query(today)).fetchall()
    titles = {row["id"]: row["title"] for row in rows}
    places = {row["country"] for row in rows if row["country"]}
    texts = (understanding.rewrittenVi, understanding.queryEn)
    expired = expired_match(cursor, texts, titles, places, today)
    names = find_names(texts, titles, places)
    if names.family:
        return Asked(expired, [] if expired else names.ids)
    records = cursor.execute(*by_ids_query(names.ids, today)).fetchall() if names.ids else []
    return Asked([*expired, *records], [])


def expired_match(cursor: psycopg.Cursor, texts, titles: dict, places: set, today: date) -> list[dict]:
    """Tên khớp nhất là học bổng đã qua hạn: trả đúng nó kèm trạng thái, không để bản gần giống thế chỗ."""
    closed = {row["id"]: row["title"] for row in cursor.execute(*expired_titles_query(today)).fetchall()}
    # Bản đang mở đứng trước trong dict: khớp ngang nhau thì bản đang mở được chọn
    names = find_names(texts, {**titles, **closed}, places)
    if names.family:
        return []
    # Câu so sánh có thể nhắc trọn tên một bản đã đóng ở vế sau
    asked = [key for key in names.ids if key in closed and (key == names.ids[0] or key in names.quoted)]
    rows = [row for key in asked for row in cursor.execute(*expired_query(key, today)).fetchall()]
    return [{**row, "expired": True} for row in rows]


def run_tool(connect: Connect, understanding: Understanding, today: date) -> list[Doc]:
    """Kết quả tra học bổng, rồi tới chương trình học nếu câu hỏi nhắc tới và học bổng có dữ liệu.

    Câu `rag` vào đây để lấy đúng học bổng được gọi tên và biết nó đã hết hạn chưa: tìm theo nghĩa hay trả về
    học bổng gần giống. Đang xem một học bổng còn mở thì không trả thẻ, RAG đã lọc theo id đó.
    """
    with connect() as connection, connection.cursor(row_factory=dict_row) as cursor:
        if understanding.intent == "rag":
            docs = asked_docs(cursor, understanding, today)
        else:
            docs = scholarship_docs(cursor, understanding, today)
        if asks_programs(understanding):
            ids = program_scholarships(cursor, understanding, today)
            docs += programs_of(cursor, ids, understanding, today)
    return docs


def asked_docs(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> list[Doc]:
    if understanding.filters.scholarshipId or asks_list(understanding):
        return [to_doc(row, "deadline_of", today) for row in closed_records(cursor, understanding, today)]
    # Chỉ có tên chung của nhiều học bổng thì để RAG chọn đoạn hợp câu hỏi nhất
    records = as_named(find_asked(cursor, understanding, today).records)
    return [to_doc(record, "search_scholarships", today) for record in records]


def as_named(records: list[dict]) -> list[dict]:
    chars = MAX_NAMED_CHARS if len(records) <= MAX_LONG_RECORDS else MAX_EXTRA_CHARS
    return [{**record, "named": True, "chars": chars} for record in records[:NAMED_LIMIT]]


def closed_records(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> list[dict]:
    """Học bổng được hỏi (theo id hoặc theo tên) mà đã qua hạn."""
    if understanding.filters.scholarshipId:
        rows = cursor.execute(*expired_query(understanding.filters.scholarshipId, today)).fetchall()
        return [{**row, "expired": True} for row in rows]
    return [row for row in find_asked(cursor, understanding, today).records if row.get("expired")]


def program_scholarships(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> list[str]:
    if understanding.filters.scholarshipId:
        return [understanding.filters.scholarshipId]
    records, family = find_asked(cursor, understanding, today)
    # Học bổng được hỏi đã qua hạn: không đưa chương trình của bản tên gần giống thế chỗ
    if records and records[0].get("expired"):
        return []
    return [str(record["id"]) for record in records] or family[:NAMED_LIMIT]


def scholarship_docs(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> list[Doc]:
    tool, filters = choose_tool(understanding), understanding.filters
    if tool != "search_scholarships":
        records = cursor.execute(*by_id_query(tool, filters.scholarshipId, today)).fetchall()
        records = records or closed_records(cursor, understanding, today)
        return [to_doc(record, tool, today) for record in records]

    records, family = find_asked(cursor, understanding, today)
    if records and not (asks_list(understanding) and has_filters(filters)):
        # Điền thêm học bổng không được hỏi thì model kể cả chúng vào câu trả lời
        return [to_doc(record, tool, today) for record in as_named(records)]
    found = cursor.execute(*search_query(filters, today, within=family)).fetchall()
    if family and not found:
        # Bộ lọc LLM đoán sai không được che mất học bổng người dùng đã nhắc tên
        found = cursor.execute(*search_query(Filters(), today, within=family)).fetchall()
    if records:
        # Tổng số khớp bộ lọc không nói gì về học bổng được gọi tên
        known = {record["id"] for record in records}
        found = [{**record, "match_total": None} for record in found if record["id"] not in known]
    # Express giữ tối đa 10 thẻ nguồn mỗi lượt: câu lai còn 5 đoạn RAG nên phần SQL cũng chỉ lấy 5
    is_list = understanding.intent == "sql" and not records
    records = [*records, *found][: LIST_LIMIT if is_list else NAMED_LIMIT]
    return [
        to_doc({**record, "brief": place >= NAMED_LIMIT}, tool, today) for place, record in enumerate(records)
    ]


def make_search_sql(connect: Connect, today: Callable[[], date] = vn_today):
    async def search_sql(understanding: Understanding) -> list[Doc]:
        # psycopg bản đồng bộ: chạy ở thread riêng để không chặn vòng lặp sự kiện (SSE, hàng đợi)
        return await asyncio.to_thread(run_tool, connect, understanding, today())

    return search_sql
