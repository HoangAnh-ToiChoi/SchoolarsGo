"""Nhánh SQL: chọn học bổng trên bản chép ở Postgres local, bằng các câu SQL cố định (`sql_queries.py`)."""

import asyncio
from collections.abc import Callable
from datetime import date

import psycopg
from psycopg.rows import dict_row

from chatbot.data.open_filter import vn_today
from chatbot.retrieval.amount_words import amount_floor, money_words
from chatbot.retrieval.asked_names import Asked, find_asked, wants_closed
from chatbot.retrieval.list_search import NAMED_LIMIT, list_records
from chatbot.retrieval.programs import asks_programs, programs_of
from chatbot.retrieval.question_kind import (
    asks_list,
    asks_more,
    has_filters,
    has_limits,
    has_topic,
    only_filters,
)
from chatbot.retrieval.sql_docs import LONG_CHARS, MAX_LONG_RECORDS, NAMED_CHARS, to_doc
from chatbot.retrieval.sql_queries import LIST_LIMIT, expired_query, open_query
from chatbot.retrieval.unfiltered import unfiltered, with_lost_filters
from chatbot.schemas.chat import Doc, Understanding

Connect = Callable[[], psycopg.Connection]


def run_tool(connect: Connect, understanding: Understanding, today: date) -> list[Doc]:
    """Kết quả tra học bổng, rồi tới chương trình học nếu câu hỏi nhắc tới và học bổng có dữ liệu.

    Câu `rag` vào đây để lấy đúng học bổng được gọi tên và biết nó đã hết hạn chưa: tìm theo nghĩa hay trả về
    học bổng gần giống. Đang xem một học bổng còn mở thì không trả thẻ, RAG đã lọc theo id đó.
    """
    is_search = has_filters(understanding.filters) and (
        asks_list(understanding) or only_filters(understanding)
    )
    # "Học bổng ở Nhật có giá trị từ 100.000 yên trở lên là gì?": nêu mức tiền là đang lọc danh sách
    is_search = is_search or bool(amount_floor(understanding)) or wants_closed(understanding)
    with connect() as connection, connection.cursor(row_factory=dict_row) as cursor:
        if understanding.intent == "rag" and not is_search:
            docs = asked_docs(cursor, understanding, today)
        else:
            docs = scholarship_docs(cursor, understanding, today)
        if asks_programs(understanding):
            ids = program_scholarships(cursor, understanding, today)
            docs += programs_of(cursor, ids, understanding, today)
    return docs


def asked_docs(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> list[Doc]:
    if understanding.filters.scholarshipId or asks_list(understanding):
        return [to_doc(row, today) for row in closed_records(cursor, understanding, today)]
    asked = find_asked(cursor, understanding, today)
    if asked.closed_list:
        return listed_docs(cursor, understanding, today, asked)
    # Chỉ có tên chung của nhiều học bổng thì để RAG chọn đoạn hợp câu hỏi nhất
    return [to_doc(record, today) for record in as_named(asked.records)]


def as_named(records: list[dict]) -> list[dict]:
    chars = LONG_CHARS if len(records) <= MAX_LONG_RECORDS else NAMED_CHARS
    return [{**record, "named": True, "chars": chars} for record in records[:NAMED_LIMIT]]


def closed_records(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> list[dict]:
    """Học bổng được hỏi (theo id hoặc theo tên) mà đã qua hạn."""
    if understanding.filters.scholarshipId:
        rows = cursor.execute(*expired_query(understanding.filters.scholarshipId, today)).fetchall()
        return [{**row, "expired": True, "chars": LONG_CHARS} for row in rows]
    return [row for row in find_asked(cursor, understanding, today).records if row.get("expired")]


def program_scholarships(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> list[str]:
    if understanding.filters.scholarshipId:
        return [understanding.filters.scholarshipId]
    records, family, *_ = find_asked(cursor, understanding, today)
    # Học bổng được hỏi đã qua hạn: không đưa chương trình của bản tên gần giống thế chỗ
    if records and records[0].get("expired"):
        return []
    return [str(record["id"]) for record in records] or family[:NAMED_LIMIT]


def scholarship_docs(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> list[Doc]:
    filters = understanding.filters
    if filters.scholarshipId:
        records = cursor.execute(*open_query(filters.scholarshipId, today)).fetchall()
        records = [{**record, "chars": LONG_CHARS} for record in records]
        return [to_doc(record, today) for record in records or closed_records(cursor, understanding, today)]
    return listed_docs(cursor, understanding, today, find_asked(cursor, understanding, today))


def listed_docs(cursor: psycopg.Cursor, understanding: Understanding, today: date, asked: Asked) -> list[Doc]:
    """Học bổng được gọi tên, không thì danh sách theo bộ lọc và tên chung."""
    records, family, is_unknown, known_words, _ = asked
    if records and not (asks_list(understanding) and has_filters(understanding.filters)):
        # Điền thêm học bổng không được hỏi thì model kể cả chúng vào câu trả lời
        return [to_doc(record, today) for record in as_named(records)]
    understanding = with_lost_filters(understanding, today)
    filters = understanding.filters
    amount = amount_floor(understanding)
    if is_unknown or not (records or family or asks_list(understanding) or has_filters(filters) or amount):
        # Danh sách cùng nước hay sắp hết hạn không liên quan gì tới cái tên được hỏi
        return []
    known = {record["id"] for record in records}
    found = [row for row in list_records(cursor, understanding, today, family) if row["id"] not in known]
    known_words |= money_words(understanding)
    by_topic = has_topic(understanding, known_words) or bool(
        unfiltered(understanding, today.year) - known_words
    )
    if by_topic and any(row["totals"] and row["totals"].found for row in found):
        # Danh sách chỉ lọc theo nước, theo bậc thì lạc khỏi ngành hay chủ đề được hỏi: để RAG tìm
        is_narrow = has_limits(filters, today) or family or amount
        found = [{**row, "totals": None} for row in found] if is_narrow else []
    asks = {"asksMore": asks_more(understanding.rewrittenVi)}
    found = [{**row, "totals": row["totals"] and row["totals"].model_copy(update=asks)} for row in found]
    if records:
        # Tổng số khớp bộ lọc không nói gì về học bổng được gọi tên
        found = [{**row, "totals": None} for row in found]
    # Express giữ tối đa 10 thẻ nguồn mỗi lượt: còn 5 đoạn RAG đi kèm (focus.py) thì phần SQL cũng chỉ lấy 5
    limit = NAMED_LIMIT if records or by_topic else LIST_LIMIT
    return [
        to_doc({**record, "brief": place >= NAMED_LIMIT}, today)
        for place, record in enumerate([*records, *found][:limit])
    ]


def make_search_sql(connect: Connect, today: Callable[[], date] = vn_today):
    async def search_sql(understanding: Understanding) -> list[Doc]:
        # psycopg bản đồng bộ: chạy ở thread riêng để không chặn vòng lặp sự kiện (SSE, hàng đợi)
        return await asyncio.to_thread(run_tool, connect, understanding, today())

    return search_sql
