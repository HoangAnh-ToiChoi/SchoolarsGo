"""Bản ghi đã duyệt (mergeData) → dòng học bổng của bản v2.

Quy tắc: giá trị đã duyệt thắng giá trị của v1; giá trị đang chờ duyệt không bao giờ vào đây. Học bổng của v1
chưa có giá trị nào được duyệt vẫn giữ nguyên dữ liệu v1, vì đó là thứ chatbot đang phục vụ.
"""

import re
from datetime import date

from chatbot.data.deadline_scope import only_europeans
from chatbot.data.key_info import DEGREES, key_info_text
from chatbot.enrich.expansion import availability
from chatbot.enrich.normalize import gpa_on_four, without_tracking
from chatbot.schemas.data import DEGREE_SEPARATOR, ScholarshipRow

DEGREE_NAMES = {**DEGREES, "Postdoc": "Sau tiến sĩ", "NonDegree": "Chương trình không cấp bằng"}
TEXTS = ("eligibility", "requirements", "benefits")
LINKS = ("applicationUrl", "officialUrl")
MAX_VALUES = 8
DECIDED = ("approved", "autoApproved")
UNKNOWN_DEADLINE = "chưa có hạn đã kiểm, xem trang chính thức"
# retrieval/deadlines.py đọc dòng này thành trạng thái "chưa nộp được"
ROUND_CLOSED = "kỳ gần nhất đã đóng; chưa có hạn của kỳ sau"
MACHINE_CHECKED = "máy đối chiếu với trang nguồn, người chưa đọc lại"


def flatten(record: dict, about: dict) -> dict:
    """Một bản ghi approvedV2 / approvedExpansion → khuôn phẳng của mergeData, chỉ giá trị đã duyệt.

    `about` cho nước và đơn vị cấp. `approved`: mọi giá trị do người duyệt; `pending`: chưa có giá trị nào.
    """
    fields = {name: field for name, field in record["fields"].items() if field["status"] in DECIDED}
    statuses = {field["status"] for field in fields.values()}
    values = {name: field["value"] for name, field in fields.items()}
    status = "pending" if not fields else "approved" if statuses == {"approved"} else "autoApproved"
    return {
        "scholarshipId": record["scholarshipId"], "title": record["title"], "country": about.get("country"),
        "provider": about.get("provider"), "sourceUrl": about.get("source_url"), "reviewStatus": status,
        "sourceType": "official" if values.get("officialUrl") else "aggregator",
        "evidence": {name: [{"url": url} for url in field["sources"]] for name, field in fields.items()},
        **values,
    }  # fmt: skip


def apply_fix(flat: dict, fix: dict | None) -> dict:
    """`fix`: một mục của crawl/deadlineFixes.json, ghi sau khi đọc lại trang chính thức nên thắng giá trị cũ.

    Mốc nộp đơn vào trường và mốc chưa rõ ngày không quyết định học bổng còn mở: chúng đi qua `fixed_entries`.
    """
    if not fix:
        return flat
    fixed = {**flat, **fix.get("fields", {})}
    if "deadlines" in fix:
        dated = [item for item in fix["deadlines"] if item["date"]]
        fixed["deadlines"] = [item for item in dated if _kind(item) == "scholarship"]
    fixed["sourceType"] = "official" if fixed.get("officialUrl") else "aggregator"
    # Máy đọc lại trang thì vẫn là máy kiểm: bản ghi không còn là "mọi giá trị do người duyệt"
    if flat["reviewStatus"] == "approved" and fix.get("decidedBy") != "owner":
        fixed["reviewStatus"] = "autoApproved"
    return fixed


def fixed_entries(fix: dict | None) -> list[dict]:
    """Mốc nộp đơn vào trường và mốc chưa rõ ngày (chỉ có ghi chú) của một mục sửa tay."""
    return [
        {"date": item["date"], "appliesTo": item.get("appliesTo", ""), "note": item.get("note", ""),
         "kind": _kind(item)}
        for item in (fix or {}).get("deadlines", [])
        if not item["date"] or _kind(item) == "admission"
    ]  # fmt: skip


def _kind(item: dict) -> str:
    return "admission" if item.get("kind") == "admission" else "scholarship"


def _scope(text: str) -> str:
    return f" ({text})" if text else ""


def _show_day(item: dict) -> str:
    school = "nộp đơn vào trường: " if item.get("kind") == "admission" else ""
    return school + date.fromisoformat(item["date"]).strftime("%d/%m/%Y") + _scope(item["appliesTo"])


def _show_score(item: dict) -> str:
    scale = f"/{item['scale']:g}" if item.get("scale") else ""
    return f"{item['value']:g}{scale}{_scope(item.get('appliesTo', ''))}"


def _show_amount(item: dict) -> str:
    unit = "%" if item["unit"] == "%" else f" {item['unit']}"
    # ":,g" chỉ giữ 6 chữ số nên 1.000.000 bị in thành 1e+06
    return f"{item['value']:,.12g}{unit}{_scope(item.get('appliesTo', ''))}"


def key_lines(record: dict) -> dict[str, str]:
    """Dòng "Thông tin chính" đủ mọi giá trị kèm phạm vi: mỗi cột của ScholarshipRow chỉ chứa một."""
    lines = {}
    if record.get("degrees"):
        lines["Bậc học"] = ", ".join(f"{DEGREE_NAMES[name]} ({name})" for name in record["degrees"])
    for label, name, show in (
        ("Hạn nộp", "deadlines", _show_day),
        ("GPA tối thiểu", "minGpa", _show_score),
        ("IELTS tối thiểu", "minIelts", _show_score),
        ("Giá trị", "amounts", _show_amount),
    ):
        if record.get(name):
            lines[label] = "; ".join(show(item) for item in record[name][:MAX_VALUES])
    if record.get("eligibleForVietnam") is not None:
        lines["Người Việt nộp được"] = "Có" if record["eligibleForVietnam"] else "Không"
    if record.get("applicationUrl"):
        lines["Link nộp đơn"] = record["applicationUrl"]
    if record.get("officialUrl"):
        lines["Trang chính thức"] = record["officialUrl"]
    return lines


def restore_links(record: dict, raw: dict) -> dict:
    """mergeData bỏ "www." để so trùng; link cho người bấm giữ bản gốc, vì có trang chỉ mở được vậy."""
    kept = {name: without_tracking(raw[name]) for name in LINKS if record.get(name) and raw.get(name)}
    return {**record, **kept}


def last_deadline(record: dict) -> str | None:
    """Học bổng còn mở tới hạn muộn nhất. Có hạn chung thì chỉ tính hạn chung.

    Mốc chỉ dành cho người châu Âu không giữ học bổng mở với sinh viên Việt Nam.
    """
    every = record.get("deadlines") or []
    days = [item for item in every if not only_europeans(item["appliesTo"])] or every
    general = [item["date"] for item in days if not item["appliesTo"]]
    return max(general or [item["date"] for item in days], default=None)


def deadline_list(record: dict, admissions: list[dict]) -> list[dict]:
    """Cột `deadlines`: hạn học bổng đã duyệt và hạn nộp đơn vào trường, mốc sớm trước, chưa rõ ngày sau."""
    entries = [
        {
            "date": item["date"],
            "appliesTo": item["appliesTo"],
            "kind": _kind(item),
            "note": "",
        }
        for item in record.get("deadlines") or []
    ]
    for item in admissions:
        entry = {name: item[name] for name in ("date", "appliesTo", "note")}
        entry["kind"] = item.get("kind", "admission")
        # Người duyệt đã ghi ngày này là hạn trường thì không ghi lại lần nữa
        if not any(e["kind"] == entry["kind"] and e["date"] == entry["date"] for e in entries if e["date"]):
            entries.append(entry)
    return sorted(entries, key=lambda e: (e["date"] is None, e["date"] or "", e["kind"]))


def fix_admissions(found: dict[str, list], fixes: dict[str, dict]) -> dict[str, list]:
    """Sửa tay sau đối chiếu, giữ nguyên output của model. `{id: {ngày: null | trường cần thay}}`.

    null là bỏ mốc; ngày model không đưa ra thì là mốc thêm mới (phải kèm `sources`).
    """
    result = {key: list(entries) for key, entries in found.items()}
    for key, changes in fixes.items():
        entries = {item["date"]: item for item in result.get(key, [])}
        for day, change in changes.items():
            if change is None:
                entries.pop(day, None)
            else:
                entries[day] = {"date": day, "appliesTo": "", "note": ""} | entries.get(day, {}) | change
        result[key] = list(entries.values())
    return result


def reopening_line(record: dict, about: dict, today: date) -> str | None:
    """Kỳ này đã đóng nhưng trang chính thức nói còn kỳ sau: vẫn giới thiệu, ghi rõ là chưa nộp được."""
    last = last_deadline(record)
    if availability([last] if last else [], about.get("recurring"), today) != "reopening":
        return None
    day = date.fromisoformat(last).strftime("%d/%m/%Y")
    return f"kỳ trước đã đóng ngày {day}; trang chính thức cho biết còn kỳ sau, chưa công bố hạn mới"


def usable(record: dict, about: dict, today: date) -> bool:
    """Học bổng mới có nên vào bản v2: phải có trang chính thức, người Việt nộp được, và có điều để nói.

    `about`: bản thu thập + kết quả duyệt. Hạn thu thập đã qua mà máy chưa xác nhận thì chờ người, không giới
    thiệu như đang mở. Mục đã sửa hạn (`fixed`) thì trang vừa được đọc lại.
    """
    if not record.get("officialUrl") or record.get("eligibleForVietnam") is False:
        return False
    if about.get("fixed"):
        return True
    collected = [item["date"] for item in about.get("collected") or [] if item["kind"] == "application"]
    if not record.get("deadlines") and collected and max(collected) < today.isoformat():
        return False
    facts = ("deadlines", "degrees", "amounts", "minIelts", "minGpa", "cycle", "eligibleForVietnam")
    return any(record.get(name) for name in facts) or bool(verified_texts(about.get("texts") or {}))


def verified_texts(texts: dict) -> dict[str, str]:
    """Câu viết lại chỉ được dùng khi câu trích của nó có nguyên văn trên trang."""
    return {
        name: "\n".join(f"- {line}" for line in texts[name]["value"])
        for name in TEXTS
        if texts.get(name, {}).get("quoteVerified")
    }


def _single(items: list | None):
    return items[0] if items and len(items) == 1 else None


def _columns(record: dict) -> dict:
    """Cột để lọc bằng SQL: mỗi cột một giá trị, đủ mọi giá trị nằm ở key_info."""
    columns = {
        "deadline": last_deadline(record), "intake": record.get("cycle"),
        "application_url": record.get("applicationUrl"), "country": record.get("country"),
        "provider": record.get("provider"), "source_url": record.get("officialUrl"),
    }  # fmt: skip
    if record.get("degrees"):
        columns["degree"] = DEGREE_SEPARATOR.join(record["degrees"])
    if gpa := _single(record.get("minGpa")):
        columns["min_gpa"] = gpa_on_four(gpa["value"], gpa.get("scale"))
    if ielts := _single(record.get("minIelts")):
        columns["min_ielts"] = ielts["value"]
    amount = _single(record.get("amounts"))
    if amount and amount["unit"] != "%":
        columns |= {"amount": amount["value"], "currency": amount["unit"]}
    return {name: value for name, value in columns.items() if value is not None}


def to_row(record: dict, old: dict | None, about: dict, today: date) -> ScholarshipRow:
    """`about`: phần ngoài mergeData, gồm `raw` (giá trị đã duyệt), `texts`, `recurring`, `collected`,
    `admissions` (mốc nộp đơn vào trường và mốc chưa rõ ngày), `checkedAt` (ngày kiểm hạn), `closed` (trang
    nói kỳ này đã đóng mà không ghi ngày)."""
    values = {name: value for name, value in (old or {}).items() if name in ScholarshipRow.model_fields}
    # Người đã xác nhận trang không ghi thì xóa giá trị cũ của v1, không giữ lại một con số sai
    raw = about.get("raw") or {}
    for name, column in (("deadlines", "deadline"), ("minGpa", "min_gpa"), ("minIelts", "min_ielts")):
        if raw.get(name) == []:
            values[column] = None
    values |= _columns(record) | verified_texts(about.get("texts") or {})
    values |= {
        "id": record["scholarshipId"], "title": record["title"],
        "updated_at": f"{today.isoformat()}T00:00:00Z",
        # Người Việt không nộp được thì không giới thiệu
        "is_active": values.get("is_active", True) and record.get("eligibleForVietnam") is not False,
    }  # fmt: skip
    if old is None:
        values["public_url"] = record["officialUrl"]
    lines = key_lines(record)
    entries = deadline_list(record, about.get("admissions") or [])
    notes = [e["note"] for e in entries if e["kind"] == "scholarship" and not e["date"] and e["note"]]
    if about.get("closed"):
        values["deadline"], lines["Hạn nộp"] = None, ROUND_CLOSED
    elif reopening := reopening_line(record, about, today):
        # Hạn cũ không còn là hạn nộp: để trống cho luật "còn mở", câu chữ nói rõ kỳ trước đã đóng
        values["deadline"], lines["Hạn nộp"] = None, reopening
    elif not record.get("deadlines") and (notes or old is None):
        lines["Hạn nộp"] = "; ".join(notes) or UNKNOWN_DEADLINE
    if record.get("reviewStatus") == "autoApproved":
        lines["Kiểm dữ liệu"] = MACHINE_CHECKED
    if entries or about.get("closed"):
        values |= {"deadlines": entries or None, "deadline_checked_at": about.get("checkedAt")}
    row = ScholarshipRow(**values)
    return row.model_copy(update={"key_info": overlay(key_info_text(row, row.title), lines)})


def overlay(text: str, lines: dict[str, str]) -> str:
    """Thay dòng cùng nhãn, thiếu thì thêm vào cuối."""
    for label, value in lines.items():
        line = f"{label}: {value}"
        pattern = re.compile(rf"^{re.escape(label)}: .*$", re.M)
        text = pattern.sub(lambda _, line=line: line, text) if pattern.search(text) else f"{text}\n{line}"
    return text
