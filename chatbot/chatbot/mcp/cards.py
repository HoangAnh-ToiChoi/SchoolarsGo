"""Một dòng scholarships thành thẻ học bổng của công cụ (spec 4.3)."""

import re
from datetime import date
from typing import NamedTuple
from urllib.parse import urlsplit

from chatbot.data.key_info import MAX_PROVIDER_CHARS
from chatbot.data.open_filter import VN_TZ
from chatbot.mcp.log import log_bad_row
from chatbot.mcp.milestones import passed_for, passed_text, scope_warning
from chatbot.mcp.places import CountryMatch
from chatbot.mcp.web_text import label
from chatbot.retrieval.deadlines import (
    STATE_TEXTS,
    admission_warning,
    entry_text,
    facts_of,
    scholarship_days,
)
from chatbot.schemas.chat import DeadlineEntry, ScholarshipFacts

MAX_TITLE_CHARS, MAX_PLACE_CHARS, MAX_URL_CHARS = 200, 80, 800
LINK_COLUMNS = ("source_url", "public_url", "application_url")
# facts_of còn biết những bản mà luật SQL coi là mở nhưng kỳ gần nhất đã đóng
OPEN_STATES = ("open", "unknown")
UNSAFE_IN_URL = re.compile(r"[\s<>\"'\\`]")

Days = tuple[date, date]


class Scholarship(NamedTuple):
    """Một dòng đã đủ điều kiện hiện ra: có link nguồn hợp lệ và đã tính trạng thái hạn."""

    record: dict
    url: str
    facts: ScholarshipFacts


def _is_web_link(url: str) -> bool:
    if len(url) > MAX_URL_CHARS or UNSAFE_IN_URL.search(url):
        return False
    try:
        parts = urlsplit(url)
        return parts.scheme in ("http", "https") and "." in (parts.hostname or "").strip(".")
    except ValueError:
        return False


def _facts(record: dict, today: date) -> ScholarshipFacts | None:
    """None khi mốc hạn trong dữ liệu sai kiểu: bỏ một học bổng còn hơn hỏng cả danh sách."""
    try:
        facts = facts_of(record, today)
        for entry in facts.deadlines:
            # facts_of không đọc ngày của hạn nộp vào trường, tới lúc dựng thẻ mới vỡ
            date.fromisoformat(entry.date or today.isoformat())
    except (ValueError, TypeError) as error:
        log_bad_row(record["id"], error)
        return None
    return facts


def read_scholarship(record: dict, today: date) -> Scholarship | None:
    """None khi không có link nguồn nào hợp lệ (người dùng không có chỗ kiểm lại) hoặc mốc hạn bị hỏng."""
    links = ((record[column] or "").strip() for column in LINK_COLUMNS)
    url = next((link for link in links if _is_web_link(link)), None)
    facts = _facts(record, today) if url else None
    return Scholarship(record, url, facts) if facts else None


def coming_days(item: Scholarship, today: date, within: Days | None = None) -> list[date]:
    """Các ngày hạn còn nộp kịp, trong khoảng được hỏi nếu có."""
    first, last = within or (today, date.max)
    days = scholarship_days(item.facts.deadlines)
    return sorted({day for day in days if max(first, today) <= day <= last})


def passed_round(item: Scholarship, today: date, degree: str | None) -> date | None:
    """Ngày hạn đã qua của bậc được hỏi, khi các mốc còn mở đều là của bậc khác."""
    return passed_for(degree, item.facts.deadlines, today) if item.facts.state in OPEN_STATES else None


def _shown_day(item: Scholarship, today: date, within: Days | None) -> date | None:
    if item.facts.state == "open":
        return next(iter(coming_days(item, today, within)), None)
    if item.facts.state == "closed":
        column = item.record["deadline"]
        days = [*scholarship_days(item.facts.deadlines), *([column.date()] if column else [])]
        return max((day for day in days if day < today), default=None)
    # Chưa rõ hạn hoặc chờ kỳ sau: ngày của kỳ trước mà để ở đây thì dễ bị đọc thành hạn còn hiệu lực
    return None


def _deadline_text(item: Scholarship, day: date | None, today: date) -> str:
    """Chỉ gồm câu do code viết: phạm vi và ghi chú của mốc hạn là chữ từ web, nằm ở `webText.deadlines`."""
    parts = [STATE_TEXTS[item.facts.state]]
    if day:
        parts.append(entry_text(DeadlineEntry(date=day.isoformat()), today))
    if item.facts.state in OPEN_STATES:
        others = [other for other in coming_days(item, today) if other != day]
        parts += [f"còn {len(others)} mốc hạn khác, tùy đợt hoặc nhóm ứng viên"] if others else []
        parts += scope_warning(item.facts.deadlines, today)
        parts += admission_warning(item.facts.deadlines, today)
    return "; ".join(parts)


def to_card(
    item: Scholarship,
    today: date,
    match: CountryMatch | None = None,
    within: Days | None = None,
    degree: str | None = None,
) -> dict:
    """`degree`: bậc người hỏi muốn học. Hạn của bậc khác không phải là hạn của người hỏi."""
    record, passed = item.record, passed_round(item, today, degree)
    # Để ngày của bậc khác ở `deadline` thì người đọc vẫn tưởng là còn kịp
    day = None if passed else _shown_day(item, today, within)
    if passed:
        warnings = admission_warning(item.facts.deadlines, today)
        text = "; ".join([passed_text(degree, passed, coming_days(item, today)), *warnings])
    else:
        text = _deadline_text(item, day, today)
    provider = record["provider"] or ""
    return {
        "id": record["id"],
        "title": label(record["title"], MAX_TITLE_CHARS) or "(tên không hiện được, xem trang nguồn)",
        # Cột này đôi khi chứa cả câu mô tả cào từ web: dài quá thì không phải tên đơn vị
        "provider": label(provider, MAX_PROVIDER_CHARS) if len(provider) <= MAX_PROVIDER_CHARS else None,
        "country": label(record["country"], MAX_PLACE_CHARS),
        "countryMatch": match,
        "degree": label(record["degree"], MAX_PLACE_CHARS),
        "state": item.facts.state,
        "deadline": day.isoformat() if day else None,
        "deadlineText": text,
        "sourceUrl": item.url,
        "dataUpdatedAt": record["updated_at"].astimezone(VN_TZ).isoformat(timespec="seconds"),
    }
