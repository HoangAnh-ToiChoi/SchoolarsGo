"""Tình trạng hạn nộp của từng học bổng, code tính theo một ngày cho trước. Model chỉ đọc lại."""

import re
from collections.abc import Callable
from datetime import date

import psycopg
from psycopg.rows import dict_row

from chatbot.data.deadline_scope import only_europeans
from chatbot.llm.source_guard import without_orders
from chatbot.schemas.chat import DeadlineEntry, Doc, ScholarshipFacts

FACT_COLUMNS = ("deadline", "is_active", "deadlines", "deadline_checked_at", "source_url", "key_info")
MAX_ENTRIES = 8
KIND_NAMES = {"scholarship": "hạn nộp học bổng", "admission": "hạn nộp đơn vào trường"}
STATE_TEXTS = {
    "open": "còn nhận hồ sơ",
    "closed": "ĐÃ HẾT HẠN, không còn nhận hồ sơ",
    "reopening": "kỳ gần nhất đã đóng, hiện chưa nộp được; chưa có hạn của kỳ sau",
    "unknown": "chưa rõ hạn nộp học bổng, không kết luận được còn kịp hay không",
}
# Phạm vi và ghi chú của mốc hạn là chữ trích từ trang web: cắt ngắn, bỏ link để khó chen chỉ dẫn vào prompt
QUOTED_MAX = 80
LINK = re.compile(r"(?:https?://|www\.)\S+", re.I)
OFFICIAL_LINE = re.compile(r"^Trang chính thức: (https?://\S+)$", re.M)
# Dòng do enrich/v2rows.py ghi khi trang nói kỳ này đã đóng, có khi không kèm ngày nào
ROUND_CLOSED = re.compile(r"^Hạn nộp: kỳ (?:trước|gần nhất) đã đóng", re.M)

LookupFacts = Callable[[list[str]], dict[str, ScholarshipFacts]]


def _dated(entries: list[DeadlineEntry], kind: str) -> list[date]:
    return sorted(date.fromisoformat(e.date) for e in entries if e.date and e.kind == kind)


def _ours(entries: list[DeadlineEntry]) -> list[DeadlineEntry]:
    return [e for e in entries if e.kind == "scholarship" and not only_europeans(e.appliesTo)]


def scholarship_days(entries: list[DeadlineEntry]) -> list[date]:
    """Các ngày hạn nộp học bổng, tăng dần, bỏ mốc chỉ dành cho người châu Âu khi còn mốc khác."""
    return _dated(_ours(entries) or entries, "scholarship")


def _entry(item: dict) -> DeadlineEntry:
    # Phạm vi và ghi chú cào từ web, hiện ở cả prompt lẫn thẻ nguồn: bỏ câu ra lệnh ngay từ đây
    entry = DeadlineEntry(**item)
    return entry.model_copy(
        update={"appliesTo": without_orders(entry.appliesTo), "note": without_orders(entry.note)}
    )


def facts_of(record: dict, today: date) -> ScholarshipFacts:
    """`record`: một dòng scholarships có đủ FACT_COLUMNS."""
    last = record["deadline"].date() if record["deadline"] else None
    entries = [_entry(item) for item in record["deadlines"] or []]
    if not entries and last:
        # Bản v1 chỉ có một cột hạn
        entries = [DeadlineEntry(date=last.isoformat())]

    ours, days = _ours(entries), scholarship_days(entries)
    if not record["is_active"] or (last and last < today):
        state = "closed"
    elif ROUND_CLOSED.search(record["key_info"] or ""):
        state = "reopening"
    elif not days:
        state = "unknown"
    elif days[-1] < today and any(not entry.date for entry in ours):
        # Đợt này đã qua, còn một đợt chưa công bố ngày
        state = "unknown"
    elif days[-1] < today:
        # Bản v2 cố ý để trống cột deadline khi trang nói còn kỳ sau. Cột còn ngày thì đó là hạn trường hoặc
        # hạn của người châu Âu: với sinh viên Việt Nam học bổng đã đóng
        state = "reopening" if last is None else "closed"
    else:
        state = "open"

    checked = record["deadline_checked_at"]
    official = OFFICIAL_LINE.search(record["key_info"] or "")
    return ScholarshipFacts(
        state=state,
        deadlines=entries,
        checkedAt=checked.isoformat() if checked else None,
        officialUrl=official.group(1) if official else None,
    )


def short(text: str) -> str:
    clean = " ".join(LINK.sub("", text).replace('"', "'").split())
    return clean if len(clean) <= QUOTED_MAX else f"{clean[:QUOTED_MAX].rstrip()}…"


def quoted(text: str) -> str:
    return f'"{clean}"' if (clean := short(text)) else ""


def entry_text(entry: DeadlineEntry, today: date) -> str:
    scope, extra = quoted(entry.appliesTo), quoted(entry.note)
    who = ", không áp dụng cho người Việt" if only_europeans(entry.appliesTo) else ""
    name = KIND_NAMES[entry.kind] + (f" ({scope}{who})" if scope else "")
    note = f" ({extra})" if extra and entry.date else ""
    if not entry.date:
        return f"{name}: {extra or 'chưa công bố'}"

    day = date.fromisoformat(entry.date)
    left = (day - today).days
    when = "hôm nay là ngày cuối" if left == 0 else f"còn {left} ngày" if left > 0 else "đã qua"
    return f"{name} {day:%d/%m/%Y}, {when}{note}"


def status_text(facts: ScholarshipFacts, today: date) -> str:
    # Quá nhiều mốc thì bỏ mốc đã qua trước, giữ các mốc còn nộp được
    kept = sorted(facts.deadlines, key=lambda entry: bool(entry.date) and entry.date < today.isoformat())
    shown = [entry for entry in facts.deadlines if entry in kept[:MAX_ENTRIES]]
    parts = [STATE_TEXTS[facts.state], *(entry_text(entry, today) for entry in shown)]
    if len(facts.deadlines) > MAX_ENTRIES:
        parts.append(f"còn {len(facts.deadlines) - MAX_ENTRIES} mốc khác trên trang chính thức")
    if facts.state in ("open", "unknown"):
        parts += admission_warning(facts.deadlines, today)
    return "; ".join(parts)


def admission_warning(entries: list[DeadlineEntry], today: date) -> list[str]:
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
