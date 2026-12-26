"""Chia phần cần người duyệt thành nhiều trang nhỏ, và ghép kết quả tải về vào dữ liệu đã duyệt.

`context` (chỉ trên máy) giữ giá trị máy đang có, vì khóa dòng không đủ để dựng lại phạm vi của một hạn nộp.
"""

import re
from collections.abc import Iterable
from datetime import date

from chatbot.enrich.approve import parse
from chatbot.enrich.auto import single_values
from chatbot.enrich.facts import LEVEL_WORDS
from chatbot.enrich.review import LABELS, key_of

PAGE_ROWS = 40
SUSPECTS = ("closed", "duplicate", "notVietnam")
LISTS = ("deadlines", "degrees", "minIelts", "minGpa", "amounts")
NUMBER = re.compile(r"\d[\d.,]*")


def values_in(field: dict) -> list:
    if field["status"] == "pending":
        return field["suggestions"]
    return [] if field["value"] is None else single_values(field)


def make_context(records: list[dict], proofs: dict, kind: str) -> dict[str, dict]:
    """`kind`: "old" ghi vào approvedV2.json, "new" ghi vào ownerDecisions.json."""
    context = {}
    for record in records:
        key, fields = record["scholarshipId"], {}
        for name, field in record["fields"].items():
            cited = [item["url"] for item in proofs[key]["evidence"].get(name, [])]
            sources = field["sources"] or list(dict.fromkeys(cited)) or [proofs[key]["sourceUrl"]]
            fields[name] = {"status": field["status"], "values": values_in(field), "sources": sources}
        context[key[:8]] = {"id": key, "title": record["title"], "kind": kind, "fields": fields}
    return context


def one_row_per_key(rows: list[dict]) -> list[dict]:
    """Hai phạm vi cùng một ngày chung khóa: gộp thành một dòng, không thì duyệt dòng này đè dòng kia."""
    merged: dict[str, dict] = {}
    for row in rows:
        old = merged.setdefault(row["Khóa"], row)
        if old is not row and row["Máy gợi ý"] not in old["Máy gợi ý"]:
            old["Máy gợi ý"] += f"; {row['Máy gợi ý']}"
    return list(merged.values())


def by_deadline(rows: list[dict], context: dict, today: date) -> list[list[dict]]:
    """Gom theo học bổng, hạn gần nhất trước. Hạn đã qua và học bổng chưa rõ hạn ở cuối."""
    groups: dict[str, list[dict]] = {}
    for row in rows:
        groups.setdefault(row["Khóa"][:8], []).append(row)

    def nearest(short: str) -> str:
        days = [item["date"] for item in context[short]["fields"].get("deadlines", {}).get("values", [])]
        return min((day for day in days if day >= today.isoformat()), default="9999")

    return [groups[short] for short in sorted(groups, key=lambda short: (nearest(short), short))]


def pages_of(groups: Iterable[list[dict]], size: int = PAGE_ROWS) -> list[list[dict]]:
    """Không tách một học bổng ra hai trang."""
    pages: list[list[dict]] = []
    for group in groups:
        if not pages or len(pages[-1]) + len(group) > size:
            pages.append([])
        pages[-1].extend(group)
    return pages


def number_in(text: str) -> float:
    found = NUMBER.search(text)
    if not found:
        raise ValueError(f"{text!r} không có số")
    raw = found.group().rstrip(".,")
    # "10.000" và "10,000" là mười nghìn; "6.5" và "6,5" là sáu rưỡi
    grouped = re.fullmatch(r"\d{1,3}(?:[.,]\d{3})+", raw)
    return float(re.sub(r"[.,]", "", raw) if grouped else raw.replace(",", "."))


def fixed_value(name: str, fix: str, old):
    """Giá trị người duyệt gõ. Chuỗi rỗng nghĩa là bỏ giá trị này."""
    if not fix:
        return None
    if name == "deadlines":
        return {**old, "date": fix}
    if name in ("minIelts", "minGpa", "amounts"):
        return {**old, "value": number_in(fix)}
    if name == "degrees" and fix not in LEVEL_WORDS:
        raise ValueError(f"bậc học phải là một trong {', '.join(LEVEL_WORDS)}")
    if name in ("applicationUrl", "officialUrl") and not re.match(r"https?://", fix):
        raise ValueError(f"{fix!r} không phải link")
    return parse(name, fix)


def settle(name: str, field: dict, verdicts: dict[str, dict]) -> dict | None:
    """Trường sau khi duyệt; None khi chưa đủ để đổi gì."""
    keys = [key_of(name, value) for value in field["values"]]
    known = {key: verdicts[key] for key in keys if key in verdicts}
    complete = len(known) == len(set(keys))
    changed = any(item["verdict"] != "Đúng" for item in known.values())
    # Trường máy còn ngờ thì phải duyệt hết; trường máy đã duyệt mà chỉ xem một mẫu đúng thì để nguyên
    if not known or not complete and (field["status"] == "pending" or not changed):
        return None
    if any(item["verdict"] == "Không chắc" for item in known.values()):
        return {"status": "unsure", "value": None, "sources": field["sources"]}
    values, sources = [], field["sources"]
    for key, value in zip(keys, field["values"], strict=True):
        item = known.get(key)
        if item and item["verdict"] == "Sai":
            value = fixed_value(name, item["fix"], value)
            if name == "officialUrl" and value:
                sources = [value]
        if value is not None and value not in values:
            values.append(value)
    if name not in LISTS and len(values) > 1:
        raise ValueError(f"mục này chỉ có một giá trị, đang có {len(values)} giá trị được chọn Đúng")
    return {
        "status": "approved",
        "value": values if name in LISTS else values[0] if values else None,
        "sources": sources,
    }


def split_hold(done: dict, today: date) -> dict:
    """Chia mục người duyệt xác nhận nghi vấn: `ended` có hạn đã qua nên luật "còn mở" tự lo (vẫn trả lời được
    "đã hết hạn"), `conflicts` lại có hạn còn tới do chính người duyệt xác nhận, còn lại thì ẩn."""
    keep, ended, conflicts = {}, [], []
    for key, reason in done["hold"].items():
        days = [item["date"] for item in done["fields"].get(key, {}).get("deadlines", {}).get("value") or []]
        if LABELS["closed"] in reason and days and max(days) < today.isoformat():
            ended.append(key)
            continue
        keep[key] = reason
        if LABELS["duplicate"] not in reason and days and max(days) >= today.isoformat():
            conflicts.append(key)
    return {"keep": keep, "ended": ended, "conflicts": conflicts}


def apply_review(decisions: list[dict], context: dict) -> dict:
    """Trả `fields[id][trường]`, `hold[id]`, `waiting` (chưa duyệt đủ), `problems` (phải sửa rồi mới ghi)."""
    groups: dict[tuple[str, str], dict[str, dict]] = {}
    fields: dict[str, dict] = {}
    hold: dict[str, str] = {}
    waiting: list[str] = []
    problems: list[str] = []
    for item in decisions:
        short, name, key = item["scholarshipId"], item["field"], item["suggested"]
        if short not in context:
            problems.append(f"{short}: không có trong lượt gán nhãn này")
            continue
        about = context[short]
        if name in SUSPECTS:
            if item["verdict"] == "Đúng":
                hold[about["id"]] = f"Người duyệt xác nhận: {LABELS[name]}. {item['note']}".strip()
            continue
        same = groups.setdefault((short, name), {})
        if key in same and (same[key]["verdict"], same[key]["fix"]) != (item["verdict"], item["fix"]):
            problems.append(f"{about['title']}, {LABELS[name]}: hai file trả lời khác nhau cho {key}")
        same[key] = item
    for (short, name), verdicts in groups.items():
        about = context[short]
        where = f"{about['title']}, {LABELS[name]}"
        field = about["fields"].get(name)
        # Bảng cũ: giá trị đã đổi từ lúc tạo bảng thì câu trả lời không còn nói về giá trị hiện tại
        if not field or verdicts.keys() - {key_of(name, value) for value in field["values"]}:
            problems.append(f"{where}: giá trị trong bảng không còn là giá trị máy đang có")
            continue
        try:
            done = settle(name, field, verdicts)
        except ValueError as error:
            problems.append(f"{where}: {error}")
            continue
        if done:
            fields.setdefault(about["id"], {})[name] = done
        elif field["status"] == "pending":
            waiting.append(where)
    return {"fields": fields, "hold": hold, "waiting": waiting, "problems": problems}
