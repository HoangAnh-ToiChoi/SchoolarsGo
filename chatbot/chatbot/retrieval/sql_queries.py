"""Các câu SQL cố định trên bản chép scholarships ở Postgres local. LLM chỉ đưa tham số (filters)."""

from datetime import date
from typing import NamedTuple

from chatbot.data.deadline_scope import EUROPEANS_SQL
from chatbot.data.open_filter import EXPIRED_SQL, OPEN_SQL
from chatbot.retrieval.amount_words import Amount
from chatbot.schemas.chat import Filters
from chatbot.schemas.data import DEGREE_SEPARATOR

Query = tuple[str, list]
LIST_LIMIT = 10
KEY_COLUMNS = (
    "id", "slug", "title", "provider", "country", "university", "degree", "field_of_study", "amount",
    "currency", "coverage", "deadline", "intake", "language", "min_gpa", "min_ielts", "source_url",
    "is_active", "updated_at", "key_info", "public_url",
    # Cần cho facts_of, không vào ScholarshipRow
    "deadlines", "deadline_checked_at",
)  # fmt: skip
TEXT_COLUMNS = ("summary", "eligibility", "requirements", "benefits")
COLUMNS = ", ".join(KEY_COLUMNS + TEXT_COLUMNS)
SELECT = f"SELECT {COLUMNS} FROM scholarships"
# Mọi mốc hạn của học bổng. Cột `deadline` chỉ giữ mốc muộn nhất: hỏi "hết hạn trong tháng 1" mà nhìn một mình
# nó thì sót học bổng nhiều đợt, nên chỉ dùng khi cột deadlines chưa có mốc nào (bản v1). Mốc chỉ dành cho
# người châu Âu không tính: hỏi hạn tháng 2 mà đưa học bổng đã đóng với người Việt từ tháng 1 là sai
ENTRIES = (
    "jsonb_array_elements(deadlines) AS entry WHERE entry->>'kind' = 'scholarship' AND entry->>'date' <> ''"
)
OURS = f"btrim(entry->>'appliesTo') !~* '{EUROPEANS_SQL}'"
DAYS = (
    f"(SELECT (entry->>'date')::date AS day FROM {ENTRIES} AND {OURS}"
    f" UNION SELECT deadline::date WHERE NOT EXISTS (SELECT 1 FROM {ENTRIES})) AS days"
)
NEXT_DAY = f"(SELECT min(day) FROM {DAYS} WHERE day >= %s)"
# Bậc "Any" là mọi bậc nên luôn khớp. Học bổng không ghi điểm tối thiểu vẫn giữ lại, nhưng xếp sau và không
# đếm là khớp (`Search.stated`)
FILTER_SQL = {
    "degree": f"(%s = ANY(string_to_array(degree, '{DEGREE_SEPARATOR}')) OR degree = 'Any')",
    "maxIelts": "(min_ielts IS NULL OR min_ielts <= %s)",
    "maxGpa": "(min_gpa IS NULL OR min_gpa <= %s)",
}
SCORE_COLUMNS = {"maxIelts": "min_ielts", "maxGpa": "min_gpa"}


class Search(NamedTuple):
    """`places`: các nước được hỏi. `within`: chỉ tìm trong các id này (học bổng cùng một tên chung).
    `full`: hỏi học bổng toàn phần, thứ mà bộ lọc của LLM không có trường riêng. `dated`: chỉ bản có hạn.
    `amount`: mức tiền tối thiểu được hỏi, đọc từ câu hỏi (amount_words.py)."""

    filters: Filters
    places: list[str] | None = None
    within: list[str] | None = None
    full: bool = False
    dated: bool = False
    amount: Amount | None = None

    def is_past(self, today: date) -> bool:
        """Hỏi một khoảng đã qua hẳn, như "đã hết hạn trong tháng 11"."""
        return bool(self.filters.deadlineBefore and self.filters.deadlineBefore < today)

    def conditions(self, today: date) -> tuple[list[str], list]:
        conditions, params = [], []
        if self.within:
            conditions.append("id::text = ANY(%s)")
            params.append(self.within)
        if self.places:
            conditions.append("lower(country) = ANY(%s)")
            params.append([place.lower() for place in self.places])
        for field, condition in FILTER_SQL.items():
            value = getattr(self.filters, field)
            if value is not None and value != "":
                conditions.append(condition)
                params.append(value)
        if self.full:
            conditions.append("(coverage IS NULL OR coverage = 'Full')")
        if self.dated:
            conditions.append("deadline IS NOT NULL")
        if self.amount:
            # Không ghi số tiền thì giữ lại như học bổng không ghi điểm: xếp sau, không đếm là khớp
            conditions.append("(amount IS NULL OR (amount >= %s AND currency = %s))")
            params += [self.amount.value, self.amount.currency]
        after, before = self.filters.deadlineAfter, self.filters.deadlineBefore
        if after or before:
            # Có ít nhất một mốc trong khoảng được hỏi. Mốc đã qua không tính (người hỏi định nộp), trừ khi
            # cả khoảng đã qua
            start = after or date.min if self.is_past(today) else max(after or today, today)
            conditions.append(f"EXISTS (SELECT 1 FROM {DAYS} WHERE day BETWEEN %s AND %s)")
            params += [start, before or date.max]
        return conditions, params

    def stated(self) -> str:
        """Biểu thức SQL đúng khi học bổng có ghi điều câu hỏi đòi. Không ghi thì chưa chắc nộp được."""
        scores = [column for field, column in SCORE_COLUMNS.items() if getattr(self.filters, field)]
        needed = [f"num_nonnulls({', '.join(scores)}) > 0"] if scores else []
        needed += ["coverage IS NOT NULL"] if self.full else []
        needed += ["amount IS NOT NULL"] if self.amount else []
        return " AND ".join(needed) or "TRUE"


def search_query(search: Search, today: date, closed: bool = False, limit: int = LIST_LIMIT) -> Query:
    """Danh sách theo bộ lọc, mỗi lượt một nhóm: còn mở (hạn gần trước) hoặc đã hết hạn (mới đóng trước)."""
    conditions, params = search.conditions(today)
    where = " AND ".join([EXPIRED_SQL if closed else OPEN_SQL, *conditions])
    stated = search.stated()
    # OVER () đếm trước LIMIT: biết còn bao nhiêu học bổng khớp mà không phải truy vấn lần hai
    counts = (
        f"{stated} AS stated, count(*) OVER () AS every, count(*) FILTER (WHERE {stated}) OVER () AS total, "
        f"count(*) FILTER (WHERE {stated} AND deadline IS NULL) OVER () AS undated"
    )
    order = "deadline DESC" if closed else f"{NEXT_DAY} ASC NULLS LAST"
    sql = (
        f"SELECT {COLUMNS}, {counts} FROM scholarships WHERE {where} "
        f"ORDER BY stated DESC, {order}, title LIMIT %s"
    )
    return sql, [today, *params, *([] if closed else [today]), limit]


def open_query(scholarship_id: str, today: date) -> Query:
    # id::text: scholarshipId lạ (không phải uuid) thì không thấy, không làm lỗi câu SQL
    return f"{SELECT} WHERE id::text = %s AND {OPEN_SQL}", [scholarship_id, today]


def expired_query(scholarship_id: str, today: date) -> Query:
    return f"{SELECT} WHERE id::text = %s AND {EXPIRED_SQL}", [scholarship_id, today]


def by_ids_query(ids: list[str], today: date) -> Query:
    where = f"id::text = ANY(%s) AND {OPEN_SQL}"
    return f"{SELECT} WHERE {where} ORDER BY array_position(%s, id::text)", [ids, today, ids]


def titles_query(today: date) -> Query:
    return f"SELECT id::text AS id, title, country FROM scholarships WHERE {OPEN_SQL} ORDER BY id", [today]


def expired_titles_query(today: date) -> Query:
    return f"SELECT id::text AS id, title, country FROM scholarships WHERE {EXPIRED_SQL} ORDER BY id", [today]
