"""Nguồn mở rộng (chính phủ, Erasmus Mundus, DAAD, Nhật Bản, trường): kiểm lại từ đầu trên văn bản trang gốc.

Bản ghi thu thập được đọc qua công cụ web có model ở giữa, nên câu trích chưa chắc nguyên văn. Ở đây chúng
chỉ là một ý kiến: code tự tải trang, hai lượt trích độc lập đưa ra giá trị (enrichFacts), rồi so với bản đó.
"""

import re
from collections import Counter
from datetime import date

from chatbot.enrich import normalize as norm
from chatbot.enrich.auto import decide, on_page, pending, single_values

# Trang chính thức + tối đa 2 trang được trích nhiều nhất: đủ hạn nộp và điều kiện mà không phình tiền model
MAX_PAGES = 3
TEXT_FIELDS = ("eligibility", "requirements", "benefits")
NO_DEADLINE = "9999-12-31"
# "Erasmus Mundus EDISS: tên dài…": trang riêng của chương trình thường chỉ ghi mã, không ghi đủ tên dài
PROGRAMME_CODE = re.compile(r"^Erasmus Mundus ([^:]{2,25}):")


def page_urls(record: dict) -> list[str]:
    cited = Counter(item["url"] for items in (record.get("evidence") or {}).values() for item in items)
    # EACEA là danh mục, không phải trang của chương trình: chỉ chứng minh được tên
    ranked = [url for url, _ in cited.most_common() if "eacea.ec.europa.eu" not in url]
    return list(dict.fromkeys(url for url in (record.get("officialUrl"), *ranked) if url))[:MAX_PAGES]


def next_deadline(record: dict, today: date) -> str:
    days = [item["date"] for item in record.get("deadlines") or [] if item["date"] >= today.isoformat()]
    return min(days, default=NO_DEADLINE)


def by_urgency(records: list[dict], today: date) -> list[dict]:
    """Hạn gần nhất trước: chạm trần tiền thì phần còn lại là học bổng chưa gấp."""
    return sorted(records, key=lambda record: (next_deadline(record, today), record["scholarshipId"]))


def to_item(record: dict, texts: dict[str, str], statuses: dict[str, str]) -> dict:
    """Đầu vào của enrichFacts và auto.decide. `texts`: URL → văn bản trang do code tải về."""
    kind = "official" if record.get("sourceKind") in (None, "official") else "aggregator"
    urls = page_urls(record)
    official = record.get("officialUrl")
    code = PROGRAMME_CODE.match(record["title"])
    return {
        "scholarshipId": record["scholarshipId"],
        "title": record["title"],
        "pageName": code.group(1) if code else record.get("pageName") or record["title"],
        "country": norm.country(record.get("country")) or "",
        "sourceUrl": official or (urls or [""])[0],
        "officialUrl": official,
        "officialFetch": statuses.get(official, "chưa tải"),
        "pages": [{"kind": kind, "url": url, "text": texts[url]} for url in urls if url in texts],
    }


def quote_status(record: dict, texts: dict[str, str]) -> dict[str, str]:
    """Từng trường: "ok" mọi câu có nguyên văn, "notFound" có câu không thấy, "noPage" chưa tải được trang."""
    result = {}
    for name, items in (record.get("evidence") or {}).items():
        known = [item for item in items if item["url"] in texts]
        if not known:
            result[name] = "noPage"
        else:
            good = all(on_page(item["quote"], texts[item["url"]]) for item in known)
            result[name] = "ok" if good and len(known) == len(items) else "notFound"
    return result


def cross_check(record: dict, fields: dict[str, dict]) -> dict[str, dict]:
    """Bản thu thập có hạn nộp khác với hai lượt trích thì hạn chờ người, dù hai lượt kia giống nhau."""
    field = fields.get("deadlines")
    collected = {item["date"] for item in record.get("deadlines") or [] if item["kind"] == "application"}
    if not field or field["status"] != "autoApproved" or not collected:
        return fields
    if collected <= {value["date"] for value in single_values(field)}:
        return fields
    known = [{"date": day, "appliesTo": "bản thu thập", "general": False} for day in sorted(collected)]
    why = "hạn khác với bản thu thập"
    return {**fields, "deadlines": pending([*field["value"], *known], why, field["sources"])}


def approve_record(record: dict, result: dict, item: dict) -> dict:
    texts = {page["url"]: page["text"] for page in item["pages"]}
    quotes = quote_status(record, texts)
    recurring = record.get("recurring") if quotes.get("recurring") == "ok" else None
    return {
        "scholarshipId": record["scholarshipId"],
        "title": record["title"],
        "provider": record.get("provider"),
        "country": item["country"] or None,
        "recurring": recurring,
        "fields": cross_check(record, decide(result, {**item, "title": item["pageName"]})),
        # Câu tự viết lại: chỉ so được câu trích, chưa qua lượt trích thứ hai nên giữ nhãn chưa kiểm chứng
        "texts": {
            name: {"value": record[name], "quoteVerified": quotes.get(name) == "ok"}
            for name in TEXT_FIELDS
            if record.get(name)
        },
    }


def availability(days: list[str], recurring: bool | None, today: date) -> str:
    """Tính mỗi lần dùng, không lưu. "reopening": kỳ này đã đóng, trang chính thức nói còn các kỳ sau."""
    if not days:
        return "unknown"
    if max(days) >= today.isoformat():
        return "open"
    return "reopening" if recurring else "closed"
