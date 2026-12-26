"""Tìm danh sách học bổng theo bộ lọc, đếm số khớp, và đưa bản gần giống khi không có học bổng nào khớp."""

from datetime import date, timedelta

import psycopg

from chatbot.retrieval.amount_words import amount_floor
from chatbot.retrieval.list_words import (
    NO_DEADLINE,
    NO_PLACE,
    NONE_IN_PLACE,
    NOT_STATED,
    OTHERS_IN_PLACE,
    asked_text,
    lacking_text,
    needs_text,
)
from chatbot.retrieval.question_kind import asks_closed, asks_full, asks_open, asks_soonest
from chatbot.retrieval.regions import countries_of, nearby, place_name
from chatbot.retrieval.sql_queries import LIST_LIMIT, Search, search_query
from chatbot.schemas.chat import Filters, ListTotals, Understanding

# Câu tìm danh sách trả nhiều hơn câu gọi tên. Từ bản ghi thứ sáu chỉ kèm "Thông tin chính" cho prompt gọn
NAMED_LIMIT = 5
# Nhóm học bổng cần tìm: False là còn mở, True là đã hết hạn kỳ này
OPEN_ONLY, BOTH = (False,), (False, True)


def list_records(
    cursor: psycopg.Cursor, understanding: Understanding, today: date, family: list[str]
) -> list[dict]:
    """Bản còn mở trước, rồi bản đã hết hạn kỳ này nếu câu hỏi không chỉ hỏi bản còn nộp được."""
    filters = understanding.filters
    if asks_closed(understanding):
        filters = closed_period(filters, today)
    places = countries_of(filters.country) if filters.country else None
    amount = amount_floor(understanding)
    search = Search(filters, places, family or None, asks_full(understanding), amount=amount)
    is_past = search.is_past(today) or asks_closed(understanding)
    if not is_past and asks_soonest(understanding) and not filters.deadlineBefore:
        rows = _search(cursor, search._replace(dated=True), today, OPEN_ONLY)
        if len(rows) == LIST_LIMIT:
            return [{**row, "totals": row["totals"].model_copy(update={"soonest": True})} for row in rows]
    if is_past:
        # Chỉ kể bản đã đóng, nhưng số đếm có cả bản còn mở: kẻo câu mở đầu nói là không còn bản nào mở
        rows = [row for row in _search(cursor, search, today, BOTH) if row.get("expired")]
    else:
        rows = _search(cursor, search, today, OPEN_ONLY if asks_open(understanding) else BOTH)
    # Không có thì xem nhóm còn lại. Mọi học bổng khớp đều đã đóng thì nói đúng như vậy
    if rows := rows or _search(cursor, search, today, BOTH):
        return rows
    if family:
        # Bộ lọc LLM đoán sai không được che mất học bổng người dùng đã nhắc tên
        return _search(cursor, Search(Filters(), within=family), today, OPEN_ONLY)
    return _nearest(cursor, search, today)


def closed_period(filters: Filters, today: date) -> Filters:
    """Khoảng hạn nộp của câu hỏi các bản đã hết hạn. Model hay ghi "đã hết hạn" thành "hạn trước hôm nay":
    bản đã đóng nào cũng thế, mà giữ mốc ấy thì `Search` tìm từ hôm nay tới hôm nay và không ra bản nào."""
    after, before = filters.deadlineAfter, filters.deadlineBefore
    if before and before < today:
        return filters
    if after and after < today:
        # "Đã hết hạn từ tháng 10": tới hôm qua
        return filters.model_copy(update={"deadlineBefore": today - timedelta(days=1)})
    return filters.model_copy(update={"deadlineAfter": None, "deadlineBefore": None})


def _nearest(cursor: psycopg.Cursor, search: Search, today: date) -> list[dict]:
    """Không có học bổng nào khớp: đưa bản gần giống, kèm câu nói rõ điều kiện nào không khớp."""
    filters = search.filters
    after, before = filters.deadlineAfter, filters.deadlineBefore
    if before:
        later = filters.model_copy(
            update={"deadlineAfter": max(after or today, today), "deadlineBefore": None}
        )
        if near := _search(cursor, search._replace(filters=later), today, OPEN_ONLY):
            asked = asked_text(filters, search.full, today, search.amount)
            return _missed(near, NO_DEADLINE.format(asked=asked))
    if not search.places:
        return []

    place = place_name(filters.country)
    here = _search(cursor, Search(Filters(), search.places), today, BOTH)
    near = _search(cursor, search._replace(places=nearby(filters.country)), today, OPEN_ONLY)
    if not here:
        return _missed(near, NO_PLACE.format(place=place))
    # Có học bổng ở nước đó nhưng không cái nào đúng các điều kiện còn lại
    words = {
        "count": here[0]["totals"].found,
        "place": place,
        "lacking": lacking_text(filters, search.full, today, search.amount),
    }
    return _missed(near or here, (NONE_IN_PLACE if near else OTHERS_IN_PLACE).format(**words))


def _missed(rows: list[dict], why: str) -> list[dict]:
    return [{**row, "totals": ListTotals(missed=why)} for row in rows[:NAMED_LIMIT]]


def _search(cursor: psycopg.Cursor, search: Search, today: date, groups: tuple[bool, ...]) -> list[dict]:
    """`groups`: các nhóm cần tìm, False là còn mở, True là đã hết hạn."""
    found = {closed: cursor.execute(*search_query(search, today, closed)).fetchall() for closed in groups}
    opened, closed = (found.get(group, []) for group in (False, True))
    asked = asked_text(search.filters, search.full, today, search.amount)
    totals = ListTotals(
        open=opened[0]["total"] if opened else 0,
        undated=opened[0]["undated"] if opened else 0,
        closed=closed[0]["total"] if closed else 0,
        asked=asked or ("khớp với tên bạn hỏi" if search.within else ""),
        after=search.filters.deadlineAfter.isoformat() if search.filters.deadlineAfter else "",
        unstated=opened[0]["every"] - opened[0]["total"] if opened else 0,
        needs=needs_text(search.filters, search.full, search.amount),
    )
    if not totals.found:
        totals = ListTotals(missed=NOT_STATED)
    rows = [*opened, *({**row, "expired": True} for row in closed if row["stated"])]
    if search.amount and totals.found:
        # Phần lớn học bổng không ghi số tiền: chỉ kể bản khớp (cả bản đã đóng), số còn lại nói gộp ở cuối
        rows = [row for row in rows if row["stated"]]
    return [{**row, "totals": totals} for row in rows]
