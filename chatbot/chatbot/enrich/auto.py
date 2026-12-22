"""Máy tự duyệt một trường khi mọi giá trị của nó qua đủ ba phép kiểm (người dùng chọn 04:14, 23/12/2026):

1. câu trích có nguyên văn trên trang chính thức;
2. code đọc lại giá trị từ chính câu trích đó và ra cùng kết quả;
3. hai lượt trích độc lập cho cùng giá trị.

Trượt một phép kiểm thì cả trường là "pending" và chờ người: thiếu một hạn nộp cũng nguy hiểm như sai.
"""

import random
import re
from datetime import date

from pydantic import BaseModel

from chatbot.crawl.text import words
from chatbot.enrich.approve import EVERYONE
from chatbot.enrich.check import dates_in, numbers_in, years_in
from chatbot.enrich.consensus import identity
from chatbot.enrich.facts import LEVEL_WORDS
from chatbot.enrich.lines import LINK
from chatbot.enrich.record import Extracted
from chatbot.enrich.scan import SAME, core
from chatbot.retrieval.name_match import plain
from chatbot.retrieval.name_match import words as name_words

LISTS = ("deadlines", "minIelts", "minGpa", "amounts", "degrees")
SINGLES = ("eligibleForVietnam", "cycle", "applicationUrl")
LOGIN = re.compile(r"/(?:login|signin|sign-in|register)\b", re.I)
# Chữ đệm trong tiêu đề bài tổng hợp, không thuộc tên học bổng
FILLER = frozenset("application process step empowering emerging exchange usa uk faqs".split())
# Mốc có ngày nhưng không phải hạn nộp học bổng: nộp hồ sơ vào trường, chọn nguyện vọng, nhận chỗ, nhập học
OTHER_DATE = re.compile(
    r"application for (?:studies|admission)|firm|insurance choice|\baccept|enrol|commenc|deposit|\boffer|"
    r"\bnotif|\bresults?\b|interview",
    re.I,
)
# "đến 17/01, 00:00" nghĩa là ngày nộp cuối là 16/01
MIDNIGHT = re.compile(r"(?<!\d)0?0[:.]00(?!\d)|\b12(?::00)? ?a\.?m\b", re.I)
# "before 1 May": ngày nộp cuối là 30/04. Không tính "on or before 1 May" và "before 13:00 on 1 May"
MONTH = r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*"
BEFORE_DATE = re.compile(
    r"(?<!or )\bbefore (?:the )?(?:[a-z]+day,? (?:the )?)?"
    rf"(?:\d{{1,2}}(?:st|nd|rd|th)?(?: of)? {MONTH}|{MONTH}\.? \d|\d{{1,2}}[./-]\d{{1,2}}[./-]\d|\d{{4}}-\d)",
    re.I,
)
PAST_DEADLINE = "hạn đã qua, có thể trang chưa cập nhật kỳ mới"
SAMPLE_SEED, SAMPLE_SHARE = 20261223, 0.10


def on_page(quote: str, text: str) -> bool:
    """Câu trích có thể ghép vài dòng bằng " … ": từng phần đều phải có trên trang."""
    parts = [words(part).strip() for part in quote.split(" … ")]
    # Câu trích đã bỏ link và giữ nhãn (lines.py): trang cũng phải bỏ như vậy mới so được
    page = words(LINK.sub(r"\1", text))
    return any(parts) and all(part in page for part in parts)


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
        # Trang đăng nhập chung của trường thì chưa chắc là nơi nộp học bổng này
        if LOGIN.search(value):
            return None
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


def names_award(title: str, text: str, country: str = "") -> bool:
    """Trang nhắc gần đủ chữ trong tên học bổng: chặn trường hợp code chọn nhầm trang của học bổng khác."""
    # Phần sau dấu "|" và ":" là lời giới thiệu của bài tổng hợp
    name = core(re.split(r"[|:]", title)[0], country) - FILLER
    return bool(name) and len(name & set(name_words(plain(text)))) >= SAME * len(name)


def official_url(item: dict) -> dict | None:
    """Trang chính thức do code chọn, không qua model: tự duyệt khi lấy được trang và trang nhắc đúng tên."""
    url = item.get("officialUrl")
    if not url:
        return None
    page = next((page for page in item["pages"] if page["url"] == url), None)
    if page and page["kind"] != "official":
        return pending([url], "trang báo hoặc trang tổng hợp, không phải của đơn vị cấp học bổng")
    if page and names_award(item["title"], page["text"], item["country"]):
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


def combine_field(wide: dict | None, strict: dict | None) -> dict | None:
    """`strict`: chỉ đọc trang chính thức; `wide`: đọc cả bài tổng hợp. Chốt khác nhau thì hỏi người."""
    if not (wide and strict):
        return strict or wide
    approved = [field for field in (strict, wide) if field["status"] == "autoApproved"]
    if len(approved) == 2 and approved[0]["value"] != approved[1]["value"]:
        return pending(
            [*single_values(strict), *single_values(wide)], "trang chính thức và lượt đọc chung khác nhau"
        )
    if approved:
        return approved[0]
    offered = [*strict["suggestions"], *(v for v in wide["suggestions"] if v not in strict["suggestions"])]
    return pending(offered, wide["why"])


def decide(result: dict, item: dict, today: date, strict: dict | None = None) -> dict[str, dict]:
    """`item`: title, country, sourceUrl, officialUrl, officialFetch, pages. `strict`: xem combine_field."""
    fields = decide_run(result, item)
    if strict:
        narrow = decide_run(strict, item)
        names = [name for name in (*LISTS, *SINGLES) if name in fields or name in narrow]
        fields |= {name: combine_field(fields.get(name), narrow.get(name)) for name in names}
    return guard_deadlines(fields, [run for run in (strict, result) if run], today)


def decide_run(result: dict, item: dict) -> dict[str, dict]:
    first, second, kept = (Extracted(**result[part]) for part in ("raw", "second", "kept"))
    # Trang chính thức không nhắc tên học bổng thì không được làm chứng cho giá trị nào
    official = [page for page in item["pages"] if page["kind"] == "official"]
    pages = [page for page in official if names_award(item["title"], page["text"], item["country"])]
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


def doubtful_deadline(field: dict, quotes: list[str], today: date) -> str | None:
    """Luật chặn thêm cho hạn nộp: sai mục này hại người dùng nhất nên chỉ cần nghi là hỏi người."""
    general = [item for item in field["value"] if item["general"]]
    if len(general) > 1:
        return "trang có nhiều hạn khác nhau, chưa rõ hạn nào của học bổng này"
    if any(MIDNIGHT.search(quote) for quote in quotes):
        return "đóng đơn lúc 0 giờ: ngày nộp cuối có thể là hôm trước"
    if any(BEFORE_DATE.search(quote) for quote in quotes):
        return "trang ghi phải nộp trước ngày này: ngày nộp cuối là hôm trước"
    if any(OTHER_DATE.search(quote) for quote in quotes):
        return "câu trích có thể nói về mốc khác, không phải hạn nộp học bổng"
    # Xét sau cùng: expansion.cross_check chấp nhận hạn đã qua khi ngoài lý do này không còn nghi vấn nào
    if any(item["date"] < today.isoformat() for item in field["value"]):
        return PAST_DEADLINE
    return None


def guard_deadlines(fields: dict[str, dict], runs: list[dict], today: date) -> dict[str, dict]:
    field = fields.get("deadlines")
    if not field or field["status"] != "autoApproved":
        return fields
    cited = [item for run in runs for item in run["kept"]["evidence"].get("deadlines", [])]
    quotes = [item["quote"] for item in cited if item["url"] in field["sources"]]
    why = doubtful_deadline(field, quotes, today)
    return fields if not why else {**fields, "deadlines": pending(field["value"], why, field["sources"])}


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
