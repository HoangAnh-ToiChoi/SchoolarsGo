"""Hạn nộp đơn vào trường: mốc thường sớm hơn hạn học bổng mà các lượt trích trước bỏ đi.

Lượt trích hẹp, chỉ chạy trên trang có nhắc đơn vào trường kèm thời gian, không đụng giá trị đã duyệt.
Chỉ giữ mốc cả hai lượt cùng đưa ra, nằm trên trang chính thức và code đọc lại được từ dòng được trích.
"""

import re
from collections.abc import Callable
from datetime import date, timedelta

from chatbot.enrich.check import MONTHS, dates_in
from chatbot.enrich.consensus import SEEDS
from chatbot.enrich.facts import COMMON, Cited, Strict, parse_day
from chatbot.enrich.lines import Source, number_pages

# Hạn trường đã qua trong kỳ này vẫn phải báo; cũ hơn nữa thường là trang của kỳ trước
KEEP_PAST = timedelta(days=180)
NEARBY_LINES = 2
MONTH = "|".join(MONTHS)
MONTH_YEAR = re.compile(rf"\b({MONTH})(?:\s*(?:-|–|—|to|and|or)\s*({MONTH}))?,?\s+(20\d\d)\b", re.I)
ADMISSION = re.compile(
    r"appl\w* (?:for|to) (?:the )?"
    r"(?:admission|stud(?:y|ies)|universit\w+|(?:master|phd|doctoral|degree)[\w' ]*?program)"
    r"|admission (?:application )?(?:deadline|closes|period)|(?:deadline|closing date)[^.\n]{0,40}\badmission"
    r"|application for (?:admission|studies)|university application",
    re.I,
)
TASK = """Report ONLY the deadlines for applying for ADMISSION to the university or study programme.
Do not report deadlines of the scholarship application itself, unless the page says one single application
serves both admission and this scholarship: then report nothing.
date: YYYY-MM-DD when the page gives day, month and year. When the page gives only a month or a period of
months, copy it as month names and year, for example "November 2026" or "November-December 2026".
appliesTo: the programme, faculty, country or round the date is limited to, in a few words;
"" for everyone."""

Ask = Callable[[str, str, type, int], object]


class AdmissionFact(Cited):
    date: str
    appliesTo: str


class Admissions(Strict):
    deadlines: list[AdmissionFact]


def mentions_admission(text: str) -> bool:
    lines = text.split("\n")
    for index, line in enumerate(lines):
        if ADMISSION.search(line):
            near = "\n".join(lines[max(index - NEARBY_LINES, 0) : index + NEARBY_LINES + 1])
            if dates_in(near) or MONTH_YEAR.search(near):
                return True
    return False


def rough_note(text: str) -> tuple[str, date] | None:
    """ "November-December 2026" → ("khoảng tháng 11–12/2026", ngày cuối của khoảng)."""
    found = MONTH_YEAR.search(text)
    if not found:
        return None
    first, last, year = found[1].lower(), (found[2] or found[1]).lower(), int(found[3])
    start, end = MONTHS.index(first) + 1, MONTHS.index(last) + 1
    # "December-January 2027": năm ghi là của tháng sau
    shown = f"{start}/{year - 1}–{end}/{year}" if start > end else f"{start}–{end}/{year}"
    if start == end:
        shown = f"{end}/{year}"
    closes = date(year + end // 12, end % 12 + 1, 1) - timedelta(days=1)
    return f"khoảng tháng {shown}", closes


def verified(source: Source, fact: AdmissionFact, today: date) -> dict | None:
    lines = [number for number in fact.lines[:3] if source.line(number)]
    if not lines or any(source.kind(number) != "official" for number in lines):
        return None
    text = "\n".join(source.line(number).text for number in lines)
    entry = {"date": None, "appliesTo": fact.appliesTo.strip(), "note": ""}
    if day := parse_day(fact.date):
        if day not in dates_in(text):
            return None
        entry["date"], closes = day.isoformat(), day
    else:
        rough = rough_note(fact.date)
        if not rough or rough not in {rough_note(found[0]) for found in MONTH_YEAR.finditer(text)}:
            return None
        entry["note"], closes = rough
    if closes < today - KEEP_PAST:
        return None
    return entry | {"sources": [source.url(lines[0])]}


def one_pass(title: str, pages: list[dict], ask: Ask, seed: int, today: date) -> dict[tuple, dict]:
    source = number_pages(pages)
    found = ask(f"{COMMON}\n\n{TASK}", f"Scholarship: {title}\n\n{source.prompt}", Admissions, seed)
    entries = [verified(source, fact, today) for fact in found.deadlines]
    return {(entry["date"], entry["note"]): entry for entry in entries if entry}


def find_admissions(item: dict, ask: Ask, today: date) -> list[dict]:
    pages = [page for page in item["pages"] if mentions_admission(page["text"])]
    if not pages:
        return []
    first = one_pass(item["title"], pages, ask, SEEDS[0], today)
    second = one_pass(item["title"], pages[::-1], ask, SEEDS[1], today)
    agreed = [first[key] for key in first.keys() & second.keys()]
    return sorted(agreed, key=lambda entry: (entry["date"] is None, entry["date"] or entry["note"]))
