"""Công cụ getScholarship: chi tiết một học bổng, kèm xét điều kiện khi người hỏi đưa hồ sơ."""

from datetime import date

from chatbot.mcp.cards import Scholarship, read_scholarship, to_card
from chatbot.mcp.eligibility import (
    ANY_DEGREE,
    DEGREE_LABELS,
    FAIL,
    PASS,
    TRUSTED_DEGREE_SOURCES,
    UNKNOWN,
    evaluate,
)
from chatbot.mcp.find_name import find_by_name
from chatbot.mcp.search import degrees_of
from chatbot.mcp.store import PROSE_COLUMNS, Store
from chatbot.mcp.web_text import facts_text, prose, trusted_by
from chatbot.retrieval.deadlines import MAX_ENTRIES, entry_text

LABELS = {PASS: "đạt", FAIL: "thiếu", UNKNOWN: "chưa rõ"}
NOT_FOUND = (
    "Không tìm thấy học bổng này trong dữ liệu ScholarsGo. Đừng đoán thông tin: kiểm lại tên, hoặc dùng "
    "searchScholarships để tìm theo nước và bậc học."
)
CHOOSE = "Tên này khớp nhiều học bổng. Hỏi lại người dùng muốn bản nào rồi gọi lại bằng id."
WHY_UNKNOWN = (
    "Dữ liệu chưa có yêu cầu về quốc tịch và tuổi nên hai mục này luôn là chưa rõ, và overall không bao giờ "
    "là đủ điều kiện. Kiểm hai mục này ở sourceUrl trước khi kết luận."
)


def check_profile(profile: dict, record: dict, today: date) -> dict:
    """Bậc học của bản v2 được coi là đáng tin (spec Q1), dù bảng không lưu nguồn của nó."""
    degrees = degrees_of(record)
    # Luật backend so với đúng một bậc: có bậc người hỏi cần thì lấy bậc đó
    wanted = [name for name in (profile.get("target_degree"), ANY_DEGREE) if name in degrees]
    degree = wanted[0] if wanted else record["degree"]
    scholarship = {**record, "degree": degree, "degree_source": TRUSTED_DEGREE_SOURCES[0]}
    result = evaluate(profile, scholarship, today.isoformat())

    checks = [{**check, "label": LABELS[check["status"]]} for check in result["checks"]]
    if degrees:
        checks[0]["need"] = ", ".join(DEGREE_LABELS.get(name, name) for name in degrees)
    return {"overall": result["overall"], "checks": checks}


def _web_text(item: Scholarship, today: date) -> dict:
    record, trusted = item.record, trusted_by(item.record, item.facts, item.url)
    texts = {column: prose(record[column] or "", trusted) for column in PROSE_COLUMNS}
    texts["keyInfo"] = facts_text(record["key_info"] or "", trusted)
    # Mốc còn nộp được đứng trước, để cắt bớt thì mất mốc đã qua
    entries = sorted(
        item.facts.deadlines, key=lambda entry: bool(entry.date) and entry.date < today.isoformat()
    )
    deadlines = [facts_text(entry_text(entry, today), trusted) for entry in entries[:MAX_ENTRIES]]
    return {**{name: text for name, text in texts.items() if text}, "deadlines": deadlines}


def _detail(store: Store, scholarship_id: str, profile: dict | None, today: date) -> dict | None:
    record = store.enabled_row(scholarship_id)
    item = read_scholarship(record, today) if record else None
    if not item:
        return None
    result = {"scholarship": {**to_card(item, today), "webText": _web_text(item, today)}, "notes": []}
    if profile is not None:
        result["eligibility"] = check_profile(profile, record, today)
        result["notes"].append(WHY_UNKNOWN)
    return result


def get_scholarship(
    store: Store, scholarship_id: str | None, name: str | None, profile: dict | None, today: date
) -> dict:
    if name is not None:
        items = {
            item.record["id"]: item
            for record in store.enabled_rows()
            if (item := read_scholarship(record, today))
        }
        ids = find_by_name(name, {key: item.record["title"] for key, item in items.items()})
        if len(ids) > 1:
            return {"candidates": [to_card(items[key], today) for key in ids], "notes": [CHOOSE]}
        scholarship_id = ids[0] if ids else ""
    return _detail(store, scholarship_id.lower(), profile, today) or {"notes": [NOT_FOUND]}
