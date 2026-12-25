"""Công cụ getScholarship: chi tiết một học bổng, kèm xét điều kiện khi người hỏi đưa hồ sơ."""

from datetime import date

from chatbot.mcp.cards import OPEN_STATES, Scholarship, read_scholarship, to_card
from chatbot.mcp.degrees import degrees_in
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
from chatbot.mcp.name_anchors import by_initials
from chatbot.mcp.search import degrees_of
from chatbot.mcp.store import PROSE_COLUMNS, Store
from chatbot.mcp.web_text import facts_text, prose, trusted_by
from chatbot.retrieval.deadlines import MAX_ENTRIES, entry_text

MAX_CANDIDATES = 5
LABELS = {PASS: "đạt", FAIL: "thiếu", UNKNOWN: "chưa rõ"}
NOT_FOUND = (
    "Không tìm thấy học bổng này trong dữ liệu ScholarsGo. Đừng đoán thông tin: kiểm lại tên, hoặc dùng "
    "searchScholarships để tìm theo nước và bậc học. Hỏi theo ngành thì dùng recommendScholarships."
)
UNSURE = (
    "Tên này chỉ trùng vài chữ trong tiêu đề, chưa chắc là học bổng được hỏi. Nếu đó là tên ngành thì dùng "
    "recommendScholarships."
)
CHOOSE = "Tên này khớp nhiều học bổng. Hỏi lại người dùng muốn bản nào rồi gọi lại bằng id."
INITIALS = (
    "Tên này chỉ khớp theo chữ cái đầu của tiêu đề, chưa chắc là học bổng được hỏi: xác nhận tiêu đề với "
    "người dùng rồi gọi lại bằng id."
)
WHY_UNKNOWN = (
    "Công cụ chưa tự xét được quốc tịch và tuổi nên hai mục này luôn là chưa rõ, và overall không bao giờ là "
    "đủ điều kiện. Xem yêu cầu về hai mục này trong webText và ở sourceUrl trước khi kết luận."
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
    card = to_card(item, today, degree=(profile or {}).get("target_degree"))
    result = {"scholarship": {**card, "webText": _web_text(item, today)}, "notes": []}
    if profile is not None:
        result["eligibility"] = check_profile(profile, record, today)
        result["notes"].append(WHY_UNKNOWN)
    return result


def _degree_labels(degrees: set[str]) -> str:
    return " / ".join(DEGREE_LABELS.get(degree, degree) for degree in sorted(degrees))


def _degree_doubt(name: str, found: list[Scholarship]) -> list[str]:
    """Tên nêu một bậc mà không bản nào có: "leeds PhD" không phải là học bổng thạc sĩ của Leeds."""
    asked = set(degrees_in(name))
    # Tiêu đề ghi đủ bậc hơn cột: "... for Master's and PhD Students" mà cột chỉ có Master
    offered = [{*degrees_of(item.record), *degrees_in(item.record["title"])} for item in found]
    if not asked or any(degrees & (asked | {ANY_DEGREE}) for degrees in offered):
        return []
    wanted = f"Tên được hỏi nêu bậc {_degree_labels(asked)}"
    if not (listed := set().union(*offered)):
        return [f"{wanted} nhưng dữ liệu chưa ghi bậc học: chưa rõ có nhận bậc đó không, xem ở sourceUrl."]
    return [
        f"{wanted}, khác bậc dữ liệu ghi ({_degree_labels(listed)}): nói rõ điều này và hỏi lại người dùng "
        "trước khi gọi bằng id."
    ]


def _doubts(name: str, found: list[Scholarship], sure: bool) -> list[str]:
    """Vì sao chưa chắc đây là học bổng được hỏi. Rỗng thì một bản tìm được có thể trả thẳng."""
    guessed = any(by_initials(name, item.record["title"]) for item in found)
    return [*([] if sure else [INITIALS if guessed else UNSURE]), *_degree_doubt(name, found)]


def _choices(items: list[Scholarship], doubts: list[str], today: date, degree: str | None) -> dict:
    """Bản còn mở đứng trước, trong mỗi nhóm giữ thứ tự gần tên nhất."""
    shown = sorted(items, key=lambda item: item.facts.state not in OPEN_STATES)[:MAX_CANDIDATES]
    notes = [*([CHOOSE] if len(items) > 1 else []), *doubts]
    if len(items) > len(shown):
        notes.append(
            f"Có {len(items)} học bổng khớp tên này, mới hiện {len(shown)} bản, bản còn mở đứng trước. Gọi "
            "lại với tên đầy đủ hơn, hoặc dùng searchScholarships để lọc theo nước và bậc học."
        )
    return {"candidates": [to_card(item, today, degree=degree) for item in shown], "notes": notes}


def get_scholarship(
    store: Store, scholarship_id: str | None, name: str | None, profile: dict | None, today: date
) -> dict:
    if name is not None:
        items = {
            item.record["id"]: item
            for record in store.enabled_rows()
            if (item := read_scholarship(record, today))
        }
        titles = {key: item.record["title"] for key, item in items.items()}
        countries = {key: item.record["country"] for key, item in items.items()}
        ids, sure = find_by_name(name, titles, countries)
        found = [items[key] for key in ids]
        doubts = _doubts(name, found, sure) if found else []
        if len(found) > 1 or doubts:
            return _choices(found, doubts, today, (profile or {}).get("target_degree"))
        scholarship_id = ids[0] if ids else ""
    return _detail(store, scholarship_id.lower(), profile, today) or {"notes": [NOT_FOUND]}
