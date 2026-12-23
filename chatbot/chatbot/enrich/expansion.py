"""Nguồn mở rộng (chính phủ, Erasmus Mundus, DAAD, Nhật Bản, trường): kiểm lại từ đầu trên văn bản trang gốc.

Bản ghi thu thập được đọc qua công cụ web có model ở giữa, nên câu trích chưa chắc nguyên văn. Ở đây chúng
chỉ là một ý kiến: code tự tải trang, hai lượt trích độc lập đưa ra giá trị (enrichFacts), rồi so với bản đó.
"""

import hashlib
import re
from collections import Counter
from datetime import date

from chatbot.crawl.text import words
from chatbot.enrich import normalize as norm
from chatbot.enrich.auto import PAST_DEADLINE, decide, pending, single_values

# Trang chính thức + tối đa 2 trang được trích nhiều nhất: đủ hạn nộp và điều kiện mà không phình tiền model
MAX_PAGES = 3
LATIN_NAME = re.compile(r"(?<!\w)[A-Z][A-Za-z0-9&.'-]*(?!\w)")
TEXT_FIELDS = ("eligibility", "requirements", "benefits")
NO_DEADLINE = "9999-12-31"
# "01/02/27" có thể là kiểu Mỹ: chỉ đọc là ngày trước khi chính trang đó chứng minh (có "28/02/27")
SLASH_DAY = re.compile(r"(?<![\d/])(\d{1,2})/(\d{1,2})/((?:20)?\d\d)(?![\d/])")
DAY_NOTE = re.compile(r" \(= 20\d\d-\d\d-\d\d\)")
# "Erasmus Mundus EDISS: tên dài…": trang riêng của chương trình thường chỉ ghi mã, không ghi đủ tên dài
# Mỗi chương trình ICP Connect một trang riêng: tên cần tìm là tên chương trình, không phải tên quỹ
ICP_PROGRAMME = re.compile(r"^VLIR-UOS ICP Connect: (.+)$")
PROGRAMME_CODE = re.compile(r"^Erasmus Mundus ([^:]{2,25}):")


def page_name(title: str) -> str:
    """Tên để tìm trên trang chính thức. Tên có chữ Việt là do mình đặt: chỉ giữ tên riêng chữ La-tinh."""
    code = PROGRAMME_CODE.match(title) or ICP_PROGRAMME.match(title)
    if code:
        return code.group(1)
    # Học bổng hiệp định đăng bằng tiếng Việt: trang ghi đúng tên tiếng Việt
    if title.isascii() or "Hiệp định" in title:
        return title
    name = re.sub(r"\([^)]*\)|Việt Nam|Đài Loan", " ", title)
    if name.startswith("DAAD EPOS – "):
        name = name.split(" – ")[1].split(",")[0]
    # Từ ngắn dưới 4 chữ chỉ giữ khi là viết tắt: "Nha khoa", "Sau đại học" cũng viết hoa đầu câu
    own = [word for word in LATIN_NAME.findall(name) if len(word) > 3 or word.isupper()]
    return " ".join(own) or title


def all_urls(record: dict) -> list[str]:
    cited = [item["url"] for items in (record.get("evidence") or {}).values() for item in items]
    return list(dict.fromkeys(url for url in (record.get("officialUrl"), *cited) if url))


def page_urls(record: dict) -> list[str]:
    cited = Counter(item["url"] for items in (record.get("evidence") or {}).values() for item in items)
    # EACEA là danh mục, không phải trang của chương trình: chỉ chứng minh được tên
    ranked = [url for url, _ in cited.most_common() if "eacea.ec.europa.eu" not in url]
    return list(dict.fromkeys(url for url in (record.get("officialUrl"), *ranked) if url))[:MAX_PAGES]


def note_days(text: str) -> str:
    """Ghi ngày ISO cạnh ngày viết bằng gạch chéo, để model và phép đọc lại hiểu cùng một ngày."""
    pairs = [(int(first), int(second)) for first, second, _ in SLASH_DAY.findall(text)]
    day_first = any(first > 12 for first, _ in pairs) and all(second <= 12 for _, second in pairs)
    if not day_first:
        return text

    def note(match: re.Match) -> str:
        day, month, year = (int(part) for part in match.groups())
        try:
            return f"{match[0]} (= {date(year % 100 + 2000, month, day).isoformat()})"
        except ValueError:
            return match[0]

    return SLASH_DAY.sub(note, text)


def squash(text: str) -> str:
    """Chỉ còn chữ, số và ký hiệu tiền: văn bản PDF hay mất hoặc thừa khoảng trắng."""
    return words(text).replace(" ", "")


def digest(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:20]


def fingerprint(quote: str) -> list[list]:
    """[số chữ, mã băm] từng phần câu trích: so được nguyên văn mà không đưa câu của trang lên GitHub."""
    parts = [squash(part) for part in re.split(r"\s*(?:…|\.\.\.)\s*", quote)]
    return [[len(part), digest(part)] for part in parts if part]


def seen(marks: list[list], text: str) -> bool:
    page = squash(text)
    return bool(marks) and all(
        any(digest(page[start : start + size]) == mark for start in range(len(page) - size + 1))
        for size, mark in marks
    )


def pack(record: dict) -> dict:
    """Phần commit được: URL, sự kiện, câu tự viết lại; câu trích chỉ còn mã băm."""
    kept = (
        "scholarshipId",
        "title",
        "provider",
        "country",
        "officialUrl",
        "sourceKind",
        "deadlines",
        "recurring",
    )
    evidence = {
        name: [{"url": item["url"], "marks": fingerprint(item["quote"])} for item in items]
        for name, items in (record.get("evidence") or {}).items()
    }
    facts = {name: record.get(name) for name in (*kept, *TEXT_FIELDS)}
    return {**facts, "country": country_of(record), "evidence": evidence}


def country_of(record: dict) -> str | None:
    """Mỗi thread thu thập ghi nước ở một chỗ; Erasmus Mundus học ở nhiều nước châu Âu."""
    if record["title"].startswith("Erasmus Mundus "):
        return "Europe"
    listed = [source.get("country") for source in record.get("sources") or []]
    return norm.country(record.get("country") or next(filter(None, listed), None))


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
    return {
        "scholarshipId": record["scholarshipId"],
        "title": record["title"],
        "pageName": page_name(record["title"]),
        "country": record.get("country") or "",
        "sourceUrl": official or (urls or [""])[0],
        "officialUrl": official,
        "officialFetch": statuses.get(official, "chưa tải"),
        "pages": [{"kind": kind, "url": url, "text": note_days(texts[url])} for url in urls if url in texts],
    }


def quote_status(record: dict, texts: dict[str, str]) -> dict[str, str]:
    """Từng trường: "ok" mọi câu có nguyên văn, "notFound" có câu không thấy, "noPage" chưa tải được trang."""
    result = {}
    for name, items in (record.get("evidence") or {}).items():
        known = [item for item in items if item["url"] in texts]
        if not known:
            result[name] = "noPage"
        else:
            good = all(seen(item["marks"], DAY_NOTE.sub("", texts[item["url"]])) for item in known)
            result[name] = "ok" if good and len(known) == len(items) else "notFound"
    return result


def cross_check(record: dict, fields: dict[str, dict]) -> dict[str, dict]:
    """Bản thu thập có hạn nộp khác với hai lượt trích thì hạn chờ người, dù hai lượt kia giống nhau."""
    field = fields.get("deadlines")
    collected = {item["date"] for item in record.get("deadlines") or [] if item["kind"] == "application"}
    if not field or not collected:
        return fields
    if field.get("why") == PAST_DEADLINE and {item["date"] for item in field["suggestions"]} == collected:
        # Cả ba lần đọc cùng ra một hạn đã qua: giữ làm hạn kỳ trước, chatbot tự nói là kỳ này đã đóng
        past = {"status": "autoApproved", "value": field["suggestions"], "sources": field["sources"]}
        return {**fields, "deadlines": past}
    if field["status"] != "autoApproved":
        return fields
    if collected <= {value["date"] for value in single_values(field)}:
        return fields
    known = [{"date": day, "appliesTo": "bản thu thập", "general": False} for day in sorted(collected)]
    why = "hạn khác với bản thu thập"
    return {**fields, "deadlines": pending([*field["value"], *known], why, field["sources"])}


def owner_record(record: dict, fields: dict[str, dict]) -> dict:
    """Bản ghi chỉ gồm phần người duyệt: câu viết lại và `recurring` chưa ai so với trang nên bỏ."""
    about = {name: record.get(name) for name in ("scholarshipId", "title", "provider", "country")}
    return {**about, "recurring": None, "fields": fields, "texts": {}}


def approve_record(record: dict, result: dict, item: dict, today: date) -> dict:
    texts = {page["url"]: page["text"] for page in item["pages"]}
    quotes = quote_status(record, texts)
    recurring = record.get("recurring") if quotes.get("recurring") == "ok" else None
    return {
        **owner_record(record, {}),
        "recurring": recurring,
        "fields": cross_check(record, decide(result, {**item, "title": item["pageName"]}, today)),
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
