"""Nhánh SQL: chọn học bổng trên bản chép ở Postgres local, bằng các câu SQL cố định (`sql_queries.py`)."""

import asyncio
from collections.abc import Callable
from datetime import date
from typing import NamedTuple

import psycopg
from psycopg.rows import dict_row

from chatbot.data.open_filter import vn_today
from chatbot.retrieval.name_match import Names, find_names, official_names
from chatbot.retrieval.programs import asks_programs, programs_of
from chatbot.retrieval.question_kind import (
    asks_full,
    asks_list,
    asks_open,
    has_filters,
    has_limits,
    has_topic,
    only_filters,
)
from chatbot.retrieval.regions import PLACE_NAMES, VIETNAMESE_NAMES, countries_of, nearby
from chatbot.retrieval.sql_docs import LONG_CHARS, MAX_LONG_RECORDS, NAMED_CHARS, to_doc
from chatbot.retrieval.sql_queries import (
    LIST_LIMIT,
    Search,
    by_ids_query,
    expired_query,
    expired_titles_query,
    open_query,
    search_query,
    titles_query,
)
from chatbot.schemas.chat import Doc, Filters, ListTotals, Understanding

Connect = Callable[[], psycopg.Connection]
# Câu tìm danh sách trả nhiều hơn câu gọi tên. Từ bản ghi thứ sáu chỉ kèm "Thông tin chính" cho prompt gọn
NAMED_LIMIT = 5


class Asked(NamedTuple):
    """`family`: id các học bổng cùng tên chung ("DAAD") khi câu hỏi không rõ là bản nào. `is_unknown`: hỏi
    một cái tên, hoặc tìm danh sách theo một chủ đề, mà không tiêu đề nào có. `words`: chữ đã khớp tên."""

    records: list[dict]
    family: list[str]
    is_unknown: bool = False
    words: frozenset[str] = frozenset()


def find_asked(cursor: psycopg.Cursor, understanding: Understanding, today: date) -> Asked:
    """Học bổng được gọi tên trong câu hỏi. Bỏ qua nước / bậc LLM đoán: tên cụ thể đáng tin hơn bộ lọc."""
    rows = cursor.execute(*titles_query(today)).fetchall()
    past = cursor.execute(*expired_titles_query(today)).fetchall()
    titles, closed = ({row["id"]: row["title"] for row in group} for group in (rows, past))
    # Kể cả nước không có học bổng nào: hỏi "học bổng Qatar" là hỏi theo nước, không phải tên học bổng
    asked = understanding.filters.country or ""
    places = {asked, *(row["country"] or "" for row in (*rows, *past)), *PLACE_NAMES}
    texts = tuple(map(official_names, (understanding.rewrittenVi, understanding.queryEn)))
    names = find_names(texts, titles, places)
    # Bản đang mở đứng trước trong dict: khớp ngang nhau thì bản đang mở được chọn
    every = find_names(texts, {**titles, **closed}, places)
    expired = [
        {**row, "expired": True}
        for key in closed_ids(every, closed, names.family)
        for row in cursor.execute(*expired_query(key, today)).fetchall()
    ]
    if names.family and names.spots & every.unknown:
        # "Erasmus Mundus EMLE": chương trình được hỏi không có, các chương trình khác cùng tên chung thì có
        return Asked(expired, [], is_unknown=not expired)
    # Tên riêng không đứng cạnh "học bổng" là chuyện của người hỏi ("mình học FPT"), không phải chủ đề
    known = names.matched | every.matched | (every.unknown - every.spots)
    if names.family:
        return Asked(expired, [] if expired else names.ids, words=known)
    # Đã nhận ra bản đã đóng thì bản đang mở chỉ trùng một chữ của tên đó không phải thứ được hỏi
    ids = [key for key in names.ids if not expired or key in every.ids]
    records = cursor.execute(*by_ids_query(ids, today)).fetchall() if ids else []
    # Câu tìm danh sách hay kể thêm trường đang học, quê quán: chỉ tính chữ đứng cạnh "học bổng"
    strange = every.spots if asks_list(understanding) else every.unknown
    is_unknown = bool(strange) and not (expired or ids)
    return Asked([*expired, *records], [], is_unknown, words=known)


def closed_ids(every: Names, closed: dict[str, str], many_open: bool) -> list[str]:
    """Tên khớp nhất là học bổng đã qua hạn: trả đúng nó kèm trạng thái, không để bản gần giống thế chỗ."""
    if every.family and (many_open or every.ids[0] not in every.covered):
        return []
    # Câu so sánh có thể nhắc trọn tên một bản đã đóng ở vế sau
    return [key for key in every.ids if key in closed and (key == every.ids[0] or key in every.quoted)]


def run_tool(connect: Connect, understanding: Understanding, today: date) -> list[Doc]:
    """Kết quả tra học bổng, rồi tới chương trình học nếu câu hỏi nhắc tới và học bổng có dữ liệu.

    Câu `rag` vào đây để lấy đúng học bổng được gọi tên và biết nó đã hết hạn chưa: tìm theo nghĩa hay trả về
    học bổng gần giống. Đang xem một học bổng còn mở thì không trả thẻ, RAG đã lọc theo id đó.
    """
    is_search = has_filters(understanding.filters) and (
        asks_list(understanding) or only_filters(understanding)
    )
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
    # Chỉ có tên chung của nhiều học bổng thì để RAG chọn đoạn hợp câu hỏi nhất
    records = as_named(find_asked(cursor, understanding, today).records)
    return [to_doc(record, today) for record in records]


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

    records, family, is_unknown, known_words = find_asked(cursor, understanding, today)
    if records and not (asks_list(understanding) and has_filters(filters)):
        # Điền thêm học bổng không được hỏi thì model kể cả chúng vào câu trả lời
        return [to_doc(record, today) for record in as_named(records)]
    if is_unknown or not (records or family or asks_list(understanding) or has_filters(filters)):
        # Danh sách cùng nước hay sắp hết hạn không liên quan gì tới cái tên được hỏi
        return []
    known = {record["id"] for record in records}
    found = [row for row in list_records(cursor, understanding, today, family) if row["id"] not in known]
    by_topic = has_topic(understanding, known_words)
    if by_topic and any(row["totals"] and row["totals"].found for row in found):
        # Danh sách chỉ lọc theo nước, theo bậc thì lạc khỏi ngành hay chủ đề được hỏi: để RAG tìm
        found = [{**row, "totals": None} for row in found] if has_limits(filters, today) or family else []
    if records:
        # Tổng số khớp bộ lọc không nói gì về học bổng được gọi tên
        found = [{**row, "totals": None} for row in found]
    # Express giữ tối đa 10 thẻ nguồn mỗi lượt: còn 5 đoạn RAG đi kèm (focus.py) thì phần SQL cũng chỉ lấy 5
    limit = NAMED_LIMIT if records or by_topic else LIST_LIMIT
    return [
        to_doc({**record, "brief": place >= NAMED_LIMIT}, today)
        for place, record in enumerate([*records, *found][:limit])
    ]


def list_records(
    cursor: psycopg.Cursor, understanding: Understanding, today: date, family: list[str]
) -> list[dict]:
    """Bản còn mở trước, rồi bản đã hết hạn kỳ này nếu câu hỏi không chỉ hỏi bản còn nộp được."""
    filters = understanding.filters
    places = countries_of(filters.country) if filters.country else None
    search = Search(filters, places, family or None, asks_full(understanding))
    rows = _search(cursor, search, today, with_closed=not asks_open(understanding))
    if rows:
        return rows
    if family:
        # Bộ lọc LLM đoán sai không được che mất học bổng người dùng đã nhắc tên
        return _search(cursor, Search(Filters(), within=family), today)

    # Không có học bổng nào khớp: đưa bản gần nhất, ghi rõ điều kiện nào không khớp để câu trả lời nói ra
    after, before = filters.deadlineAfter, filters.deadlineBefore
    if before:
        later = filters.model_copy(
            update={"deadlineAfter": max(after or today, today), "deadlineBefore": None}
        )
        if near := _search(cursor, search._replace(filters=later), today):
            return [{**row, "totals": ListTotals(missed="deadline")} for row in near[:NAMED_LIMIT]]
    if places:
        near = _search(cursor, search._replace(places=nearby(filters.country)), today)
        nothing = ListTotals(missed="country", place=VIETNAMESE_NAMES.get(filters.country, filters.country))
        return [{**row, "totals": nothing} for row in near[:NAMED_LIMIT]]
    return []


def _search(cursor: psycopg.Cursor, search: Search, today: date, with_closed: bool = False) -> list[dict]:
    found = cursor.execute(*search_query(search, today)).fetchall()
    closed = cursor.execute(*search_query(search, today, closed=True)).fetchall() if with_closed else []
    totals = ListTotals(
        open=found[0]["total"] if found else 0,
        undated=found[0]["undated"] if found else 0,
        closed=closed[0]["total"] if closed else 0,
    )
    rows = [*found, *({**row, "expired": True} for row in closed)]
    # Học bổng không ghi điểm tối thiểu chỉ kể thêm, không tính là khớp
    has_match = totals.open or totals.closed
    return [{**row, "totals": totals if row["stated"] or not has_match else None} for row in rows]


def make_search_sql(connect: Connect, today: Callable[[], date] = vn_today):
    async def search_sql(understanding: Understanding) -> list[Doc]:
        # psycopg bản đồng bộ: chạy ở thread riêng để không chặn vòng lặp sự kiện (SSE, hàng đợi)
        return await asyncio.to_thread(run_tool, connect, understanding, today())

    return search_sql
