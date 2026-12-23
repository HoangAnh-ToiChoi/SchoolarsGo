"""Tình trạng hạn nộp của từng học bổng, code tính theo một ngày cho trước. Model chỉ đọc lại."""

import re
from collections.abc import Callable
from datetime import date

import psycopg
from psycopg.rows import dict_row

from chatbot.schemas.chat import DeadlineEntry, Doc, ScholarshipFacts

FACT_COLUMNS = ("deadline", "is_active", "deadlines", "deadline_checked_at", "source_url", "key_info")
MAX_ENTRIES = 8
KIND_NAMES = {"scholarship": "hạn nộp học bổng", "admission": "hạn nộp đơn vào trường"}
STATE_TEXTS = {
    "open": "còn nhận hồ sơ",
    "closed": "ĐÃ HẾT HẠN, không còn nhận hồ sơ",
    "reopening": "kỳ trước đã đóng, còn kỳ sau nhưng chưa công bố hạn mới, hiện chưa nộp được",
    "unknown": "chưa có hạn nộp học bổng đã kiểm, không kết luận được còn kịp hay không",
}
OFFICIAL_LINE = re.compile(r"^Trang chính thức: (https?://\S+)$", re.M)

LookupFacts = Callable[[list[str]], dict[str, ScholarshipFacts]]


def _dated(entries: list[DeadlineEntry], kind: str) -> list[date]:
    return sorted(date.fromisoformat(e.date) for e in entries if e.date and e.kind == kind)


def facts_of(record: dict, today: date) -> ScholarshipFacts:
    """`record`: một dòng scholarships có đủ FACT_COLUMNS."""
    last = record["deadline"].date() if record["deadline"] else None
    entries = [DeadlineEntry(**item) for item in record["deadlines"] or []]
    if not entries and last:
        # Bản v1 chỉ có một cột hạn
        entries = [DeadlineEntry(date=last.isoformat())]

    if not record["is_active"] or (last and last < today):
        state = "closed"
    elif not (days := _dated(entries, "scholarship")):
        state = "unknown"
    else:
        # Hạn cũ đã qua mà cột deadline trống: bản v2 cố ý xóa cột này khi trang nói còn kỳ sau
        state = "reopening" if last is None and days[-1] < today else "open"

    checked = record["deadline_checked_at"]
    official = OFFICIAL_LINE.search(record["key_info"] or "")
    return ScholarshipFacts(
        state=state,
        deadlines=entries,
        checkedAt=checked.isoformat() if checked else None,
        officialUrl=official.group(1) if official else None,
    )


def entry_text(entry: DeadlineEntry, today: date) -> str:
    name = KIND_NAMES[entry.kind] + (f" ({entry.appliesTo})" if entry.appliesTo else "")
    note = f" ({entry.note})" if entry.note and entry.date else ""
    if not entry.date:
        return f"{name}: {entry.note or 'chưa công bố'}"

    day = date.fromisoformat(entry.date)
    left = (day - today).days
    when = "hôm nay là ngày cuối" if left == 0 else f"còn {left} ngày" if left > 0 else "đã qua"
    return f"{name} {day:%d/%m/%Y}, {when}{note}"


def status_text(facts: ScholarshipFacts, today: date) -> str:
    parts = [STATE_TEXTS[facts.state], *(entry_text(entry, today) for entry in facts.deadlines[:MAX_ENTRIES])]
    if len(facts.deadlines) > MAX_ENTRIES:
        parts.append(f"còn {len(facts.deadlines) - MAX_ENTRIES} mốc khác trên trang chính thức")
    if facts.state in ("open", "unknown"):
        parts += _admission_warning(facts.deadlines, today)
    return "; ".join(parts)


def _admission_warning(entries: list[DeadlineEntry], today: date) -> list[str]:
    """Phải nộp đơn vào trường trước: hạn học bổng còn mà hạn trường đã qua thì cũng không kịp nữa."""
    schools = _dated(entries, "admission")
    if not schools:
        return []
    if schools[-1] < today:
        return ["LƯU Ý: mọi hạn nộp đơn vào trường đã biết đều đã qua, cần hỏi trường trước khi nộp"]

    coming = next(day for day in schools if day >= today)
    scholarship = next((day for day in _dated(entries, "scholarship") if day >= today), None)
    if scholarship and coming >= scholarship:
        return []
    return [f"LƯU Ý: phải kịp nộp đơn vào trường trước, mốc sớm nhất là {coming:%d/%m/%Y}"]


def make_lookup_facts(connect: Callable[[], psycopg.Connection], today: Callable[[], date]) -> LookupFacts:
    def lookup(ids: list[str]) -> dict[str, ScholarshipFacts]:
        if not ids:
            return {}
        sql = f"SELECT id::text AS id, {', '.join(FACT_COLUMNS)} FROM scholarships WHERE id::text = ANY(%s)"
        with connect() as connection, connection.cursor(row_factory=dict_row) as cursor:
            rows = cursor.execute(sql, [ids]).fetchall()
        return {row["id"]: facts_of(row, today()) for row in rows}

    return lookup


def with_facts(docs: list[Doc], lookup: LookupFacts) -> list[Doc]:
    """Gắn tình trạng vào đoạn RAG và bỏ đoạn của học bổng đã đóng: chỉ mục dựng từ trước nên có thể đã cũ.

    Học bổng đã đóng mà được hỏi đích danh thì nhánh SQL trả về riêng, kèm trạng thái.
    """
    found = lookup(list(dict.fromkeys(doc.scholarshipId for doc in docs if doc.scholarshipId)))
    marked = [
        doc.model_copy(update={"facts": found.get(doc.scholarshipId)}) if doc.scholarshipId else doc
        for doc in docs
    ]
    return [doc for doc in marked if not doc.facts or doc.facts.state != "closed"]
