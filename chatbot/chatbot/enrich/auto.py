"""Máy tự duyệt một trường khi mọi giá trị của nó qua đủ ba phép kiểm (người dùng chọn 04:14, 23/12/2026):

1. câu trích có nguyên văn trên trang chính thức;
2. code đọc lại giá trị từ chính câu trích đó và ra cùng kết quả;
3. hai lượt trích độc lập cho cùng giá trị.

Trượt một phép kiểm thì cả trường là "pending" và chờ người: thiếu một hạn nộp cũng nguy hiểm như sai.
"""

import random
import re

from pydantic import BaseModel

from chatbot.crawl.text import words
from chatbot.enrich.approve import EVERYONE
from chatbot.enrich.check import dates_in, numbers_in, years_in
from chatbot.enrich.consensus import identity
from chatbot.enrich.facts import LEVEL_WORDS
from chatbot.enrich.record import Extracted
from chatbot.enrich.scan import SAME, core

LISTS = ("deadlines", "minIelts", "minGpa", "amounts", "degrees")
SINGLES = ("eligibleForVietnam", "cycle", "applicationUrl")
SAMPLE_SEED, SAMPLE_SHARE = 20261223, 0.10


def on_page(quote: str, text: str) -> bool:
    """Câu trích có thể ghép vài dòng bằng " … ": từng phần đều phải có trên trang."""
    parts = [words(part).strip() for part in quote.split(" … ")]
    return any(parts) and all(part in words(text) for part in parts)


def reads_back(name: str, value, quote: str) -> bool:
    if name == "deadlines":
        return value.date in dates_in(quote)
    if name in ("minIelts", "minGpa", "amounts"):
        return value.value in numbers_in(quote)
    if name == "degrees":
        return bool(re.search(LEVEL_WORDS[value], quote, re.I))
    return name != "cycle" or years_in(value) <= years_in(quote)


def official_source(name: str, value, record: Extracted, pages: list[dict]) -> str | None:
    """URL trang chính thức chứng minh giá trị này (phép kiểm 1 và 2), không có thì None."""
    texts = {page["url"]: page["text"] for page in pages if page["kind"] == "official"}
    if name == "applicationUrl":
        # Link không có câu trích: phải nằm đúng trên trang chính thức
        return next((url for url, text in texts.items() if f"]({value})" in text), None)
    for item in record.evidence.get(name, []):
        if item.url in texts and on_page(item.quote, texts[item.url]) and reads_back(name, value, item.quote):
            return item.url
    return None


def proposals(name: str, record: Extracted) -> list:
    value = getattr(record, name)
    return list(value) if name in LISTS else [] if value is None else [value]


def decide_field(
    name: str, first: Extracted, second: Extracted, kept: Extracted, pages: list[dict]
) -> dict | None:
    """None khi không lượt nào đưa ra giá trị. `suggestions`: giá trị cho người xem khi trường đang chờ."""
    offered = {identity(name, value): value for run in (second, first) for value in proposals(name, run)}
    if not offered:
        return None
    # So thẳng hai lượt, không tin sẵn phần đã lọc trong `kept`
    seen_by_first, seen_by_second = (
        {identity(name, value) for value in proposals(name, run)} for run in (first, second)
    )
    both = seen_by_first & seen_by_second
    agreed = {
        identity(name, value): value for value in proposals(name, kept) if identity(name, value) in both
    }
    sources = {key: official_source(name, value, kept, pages) for key, value in agreed.items()}
    reasons = []
    if offered.keys() - agreed.keys():
        reasons.append("hai lượt không cùng kết quả")
    if None in sources.values():
        reasons.append("chưa có câu trích khớp trên trang chính thức")
    if reasons:
        everything = {**offered, **agreed}
        return pending([stored(name, value) for value in everything.values()], "; ".join(reasons))
    values = [stored(name, value) for value in agreed.values()]
    proof = [url for url in dict.fromkeys(sources.values()) if url]
    return {"status": "autoApproved", "value": values if name in LISTS else values[0], "sources": proof}


def names_award(title: str, text: str) -> bool:
    """Trang nhắc gần đủ chữ trong tên học bổng: chặn trường hợp code chọn nhầm trang của học bổng khác."""
    name = core(title, "")
    return bool(name) and len(name & set(words(text).split())) >= SAME * len(name)


def official_url(item: dict) -> dict | None:
    """Trang chính thức do code chọn, không qua model: tự duyệt khi lấy được trang và trang nhắc đúng tên."""
    url = item.get("officialUrl")
    if not url:
        return None
    page = next((page for page in item["pages"] if page["url"] == url), None)
    if page and names_award(item["title"], page["text"]):
        return {"status": "autoApproved", "value": url, "sources": [item["sourceUrl"]]}
    why = "trang không nhắc đủ tên học bổng" if page else f"không lấy được trang: {item['officialFetch']}"
    return pending([url], why)


def pending(suggestions: list, why: str, sources: list[str] | None = None) -> dict:
    field = {"status": "pending", "value": None, "sources": sources or []}
    return {**field, "suggestions": suggestions, "why": why}


def stored(name: str, value):
    """Cùng khuôn với giá trị người duyệt (approve.py)."""
    if name == "deadlines":
        scope = "" if value.appliesTo in EVERYONE else value.appliesTo
        return {"date": value.date.isoformat(), "appliesTo": scope, "general": not scope}
    return value.model_dump(mode="json") if isinstance(value, BaseModel) else value


def decide(result: dict, item: dict) -> dict[str, dict]:
    """`item`: title, country, sourceUrl, officialUrl, officialFetch, pages (kèm text)."""
    first, second, kept = (Extracted(**result[part]) for part in ("raw", "second", "kept"))
    # Trang chính thức không nhắc tên học bổng thì không được làm chứng cho giá trị nào
    official = [page for page in item["pages"] if page["kind"] == "official"]
    pages = [page for page in official if names_award(item["title"], page["text"])]
    fields = {name: decide_field(name, first, second, kept, pages) for name in (*LISTS, *SINGLES)}
    fields["officialUrl"] = official_url(item)
    vietnam = fields["eligibleForVietnam"]
    if item["country"] == "Vietnam" and vietnam and vietnam["status"] == "autoApproved":
        # "Sinh viên quốc tế" của trường Việt Nam thường là người nước ngoài
        why = "học bổng tại Việt Nam, cần xem có nhận người Việt không"
        fields["eligibleForVietnam"] = pending([vietnam["value"]], why, vietnam["sources"])
    return {name: field for name, field in fields.items() if field}


def keep_human(decided: dict[str, dict], reviewed: dict[str, dict]) -> dict[str, dict]:
    """Trường người đã duyệt luôn thắng, kể cả khi người duyệt chốt để trống hoặc chưa chắc."""
    return {**decided, **reviewed}


def single_values(field: dict) -> list:
    return field["value"] if isinstance(field["value"], list) else [field["value"]]


def sample(
    records: list[dict], share: float = SAMPLE_SHARE, seed: int = SAMPLE_SEED
) -> set[tuple[str, str, int]]:
    """Mẫu ngẫu nhiên các giá trị máy tự duyệt: (id, trường, vị trí giá trị). Cùng seed ra cùng mẫu."""
    values = [
        (record["scholarshipId"], name, index)
        for record in sorted(records, key=lambda record: record["scholarshipId"])
        for name, field in sorted(record["fields"].items())
        if field["status"] == "autoApproved"
        for index in range(len(single_values(field)))
    ]
    return set(random.Random(seed).sample(values, max(round(len(values) * share), 1) if values else 0))
