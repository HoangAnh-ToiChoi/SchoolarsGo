"""Học bổng được gọi tên trong câu hỏi: so chữ với tiêu đề của bản đang mở và bản đã hết hạn."""

from datetime import date
from typing import NamedTuple

import psycopg

from chatbot.retrieval.amount_words import amount_floor
from chatbot.retrieval.name_match import Names, find_names, official_names
from chatbot.retrieval.question_kind import asks_closed, asks_compare, asks_list, has_filters
from chatbot.retrieval.regions import PLACE_NAMES
from chatbot.retrieval.sql_queries import by_ids_query, expired_query, expired_titles_query, titles_query
from chatbot.schemas.chat import Understanding


class Asked(NamedTuple):
    """`family`: id các học bổng cùng tên chung ("DAAD") khi câu hỏi không rõ là bản nào. `is_unknown`: hỏi
    một cái tên, hoặc tìm danh sách theo một chủ đề, mà không tiêu đề nào có. `words`: chữ đã khớp tên.
    `closed_list`: hỏi các bản đã hết hạn, `family` khi đó gồm cả bản đã đóng."""

    records: list[dict]
    family: list[str]
    is_unknown: bool = False
    words: frozenset[str] = frozenset()
    closed_list: bool = False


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
    if follows_on(understanding, every):
        # Câu nối tiếp bị viết lại thành câu hỏi chung, không còn tên: lấy tên người dùng nêu ở lượt trước
        before = (official_names(understanding.previous),)
        if (carried := find_names(before, {**titles, **closed}, places)).ids:
            names, every = find_names(before, titles, places), carried
    if closed_of(understanding, every) and not every.spots & every.unknown:
        # "Những học bổng Zenta nào đã hết hạn": bản đã đóng không nằm trong các bản đang mở, phải tìm trong
        # mọi bản cùng tên. Trả bản đang mở như học bổng được gọi tên thì thành trả lời ngược câu hỏi
        known = names.matched | every.matched | (every.unknown - every.spots)
        return Asked([], every.ids, words=known, closed_list=True)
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


def follows_on(understanding: Understanding, every: Names) -> bool:
    """Lượt trước người dùng có nêu tên, còn câu này không gọi tên học bổng nào và cũng không lọc gì."""
    filters = understanding.filters
    searches = has_filters(filters) or asks_list(understanding) or amount_floor(understanding)
    return bool(understanding.previous) and not (
        every.ids or every.unknown or filters.scholarshipId or searches
    )


def wants_closed(understanding: Understanding) -> bool:
    """Tìm danh sách các bản đã hết hạn, không phải hỏi một học bổng đã đóng chưa."""
    return asks_list(understanding) and asks_closed(understanding)


def closed_of(understanding: Understanding, every: Names) -> bool:
    """Hỏi các bản đã hết hạn của tên được nhắc. "Học bổng Zenta đã hết hạn nộp rồi" không có chữ "những",
    "nào", nhưng Zenta là tên chung của nhiều học bổng thì cũng là hỏi danh sách (lỗi gặp ở lượt testV2)."""
    if not (every.ids and asks_closed(understanding)) or asks_compare(understanding):
        return False
    return asks_list(understanding) or (len(every.ids) > 1 and not every.quoted)


def closed_ids(every: Names, closed: dict[str, str], many_open: bool) -> list[str]:
    """Tên khớp nhất là học bổng đã qua hạn: trả đúng nó kèm trạng thái, không để bản gần giống thế chỗ."""
    if every.family and (many_open or every.ids[0] not in every.covered):
        return []
    # Câu so sánh có thể nhắc trọn tên một bản đã đóng ở vế sau
    return [key for key in every.ids if key in closed and (key == every.ids[0] or key in every.quoted)]
