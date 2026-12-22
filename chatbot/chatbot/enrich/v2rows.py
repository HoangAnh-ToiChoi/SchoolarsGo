"""Bản ghi đã duyệt (mergeData) → dòng học bổng và chunk của index v2.

Quy tắc: giá trị đã duyệt thắng giá trị của v1; giá trị đang chờ duyệt không bao giờ vào đây. Học bổng của v1
chưa có giá trị nào được duyệt vẫn giữ nguyên dữ liệu v1, vì đó là thứ chatbot đang phục vụ.
"""

import re
from datetime import date

from chatbot.data.key_info import DEGREES
from chatbot.enrich.normalize import gpa_on_four
from chatbot.schemas.data import Chunk, ScholarshipRow

DEGREE_NAMES = {**DEGREES, "Postdoc": "Sau tiến sĩ", "NonDegree": "Chương trình không cấp bằng"}
TEXTS = ("eligibility", "requirements", "benefits")
LINKS = ("applicationUrl", "officialUrl")
MAX_VALUES = 8
DECIDED = ("approved", "autoApproved")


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


def _scope(text: str) -> str:
    return f" ({text})" if text else ""


def _show_day(item: dict) -> str:
    return date.fromisoformat(item["date"]).strftime("%d/%m/%Y") + _scope(item["appliesTo"])


def _show_score(item: dict) -> str:
    scale = f"/{item['scale']:g}" if item.get("scale") else ""
    return f"{item['value']:g}{scale}{_scope(item.get('appliesTo', ''))}"


def _show_amount(item: dict) -> str:
    unit = "%" if item["unit"] == "%" else f" {item['unit']}"
    return f"{item['value']:,g}{unit}{_scope(item.get('appliesTo', ''))}"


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
    return {**record, **{name: raw[name] for name in LINKS if record.get(name) and raw.get(name)}}


def last_deadline(record: dict) -> str | None:
    """Học bổng còn mở tới hạn muộn nhất. Có hạn chung thì chỉ tính hạn chung."""
    days = record.get("deadlines") or []
    general = [item["date"] for item in days if not item["appliesTo"]]
    return max(general or [item["date"] for item in days], default=None)


def _single(items: list | None):
    return items[0] if items and len(items) == 1 else None


def to_row(record: dict, old: dict | None, texts: dict, today: date) -> ScholarshipRow:
    base = {name: value for name, value in (old or {}).items() if name in ScholarshipRow.model_fields}
    fresh = {
        "id": record["scholarshipId"], "title": record["title"], "deadline": last_deadline(record),
        "intake": record.get("cycle"), "application_url": record.get("applicationUrl"),
        "country": record.get("country"), "provider": record.get("provider"),
        "source_url": record.get("officialUrl"),
    }  # fmt: skip
    if record.get("degrees"):
        only = _single(record["degrees"])
        fresh["degree"] = only if only in ("Bachelor", "Master", "PhD") else "Any"
    if gpa := _single(record.get("minGpa")):
        fresh["min_gpa"] = gpa_on_four(gpa["value"], gpa.get("scale"))
    if ielts := _single(record.get("minIelts")):
        fresh["min_ielts"] = ielts["value"]
    amount = _single(record.get("amounts"))
    if amount and amount["unit"] != "%":
        fresh |= {"amount": amount["value"], "currency": amount["unit"]}
    if not record.get("country") and record["title"].startswith("Erasmus Mundus"):
        # Học ở nhiều nước: "International" là giá trị bộ lọc nước luôn giữ lại
        fresh["country"] = "International"
    for name in TEXTS:
        # Câu viết lại chỉ được dùng khi câu trích của nó có nguyên văn trên trang
        if texts.get(name, {}).get("quoteVerified"):
            fresh[name] = "\n".join(f"- {line}" for line in texts[name]["value"])
    merged = base | {name: value for name, value in fresh.items() if value is not None}
    merged.setdefault("updated_at", today.isoformat())
    return ScholarshipRow(**merged)


def finish_chunk(chunk: Chunk, record: dict | None, in_app: bool) -> Chunk:
    """Ghi dòng đầy đủ vào "Thông tin chính"; học bổng chưa có trong app thì thẻ nguồn mở trang chính thức."""
    if record is None:
        return chunk
    changes = {}
    if chunk.chunkId.endswith("#keyInfo"):
        text = chunk.text
        for label, value in key_lines(record).items():
            line = f"{label}: {value}"
            pattern = re.compile(rf"^{re.escape(label)}: .*$", re.M)
            text = pattern.sub(lambda _, line=line: line, text) if pattern.search(text) else f"{text}\n{line}"
        changes["text"] = text
    if not in_app and chunk.sourceUrl:
        changes["url"] = chunk.sourceUrl
    return chunk.model_copy(update=changes)
