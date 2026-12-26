"""Đọc mọi ngày trong câu trả lời tiếng Việt, để eval/factSweep.py bắt ngày sai.

Viết riêng cho việc đo, cố ý không dùng lại chatbot/evaluation/facts.py hay code dựng câu trả lời: hai bên
dùng chung một bộ đọc thì cùng bỏ sót một kiểu viết mà không ai biết.
"""

import re
from typing import NamedTuple


class Day(NamedTuple):
    """`day`, `year` là None khi câu trả lời chỉ ghi tháng hoặc không ghi năm."""

    day: int | None
    month: int
    year: int | None


MONTHS = {
    name: number
    for number, names in enumerate(
        ("jan january", "feb february", "mar march", "apr april", "may", "jun june", "jul july",
         "aug august", "sep sept september", "oct october", "nov november", "dec december"), start=1
    )
    for name in names.split()
}  # fmt: skip
EN = "|".join(sorted(MONTHS, key=len, reverse=True))
YEAR = r"(20\d\d)"
SPACES = dict.fromkeys(map(ord, "\u00a0\u2007\u2009\u202f\u200b*_"), " ")
DASHES = dict.fromkeys(map(ord, "‐‑‒–—−"), "-")
URL = re.compile(r"https?://\S+")


def clean(text: str) -> str:
    return re.sub(r"[ \t]+", " ", URL.sub(" ", text).translate({**SPACES, **DASHES})).lower()


def number(text: str | None) -> int | None:
    return int(text) if text else None


# Thứ tự quan trọng: kiểu dài đứng trước, đoạn đã khớp bị xóa để kiểu ngắn không đọc lại một phần của nó
PATTERNS = (
    # 2027-01-31
    (rf"(?<!\d){YEAR}-(\d\d)-(\d\d)(?!\d)", lambda m: [Day(int(m[3]), int(m[2]), int(m[1]))]),
    # 15-20/01/2027
    (
        rf"(?<![\d/])(\d{{1,2}}) ?- ?(\d{{1,2}}) ?/ ?(\d{{1,2}}) ?/ ?{YEAR}",
        lambda m: [Day(int(m[i]), int(m[3]), int(m[4])) for i in (1, 2)],
    ),
    # 31/01/2027, 31 / 01 / 2027, 31-01-2027, 31.01.2027
    (
        rf"(?<!\d)(\d{{1,2}}) ?([/.-]) ?(\d{{1,2}}) ?\2 ?{YEAR}(?!\d)",
        lambda m: [Day(int(m[1]), int(m[3]), int(m[4]))],
    ),
    # 6 tháng 1 năm 2027, 6 tháng 1, 2027, 6 tháng 1/2027, 6 tháng 1
    (
        rf"(?<!\d)(\d{{1,2}}) tháng (\d{{1,2}})(?!\d)(?: ?(?:năm|,|/|-)? ?{YEAR})?",
        lambda m: [Day(int(m[1]), int(m[2]), number(m[3]))],
    ),
    # tháng 11-12/2026, tháng 11 đến tháng 12 năm 2026
    (
        rf"tháng (\d{{1,2}}) ?(?:-|đến|tới|và) ?(?:tháng )?(\d{{1,2}}) ?(?:/|năm|-|,)? ?{YEAR}",
        lambda m: [Day(None, int(m[i]), int(m[3])) for i in (1, 2)],
    ),
    # tháng 1/2027, tháng 1 năm 2027, tháng 1
    (
        rf"tháng (\d{{1,2}})(?!\d)(?: ?(?:/|năm|-|,)? ?{YEAR})?",
        lambda m: [Day(None, int(m[1]), number(m[2]))],
    ),
    # january 6, 2027 · january 6th
    (
        rf"\b({EN})\.? (\d{{1,2}})(?:st|nd|rd|th)?(?!\d)(?:,? {YEAR})?",
        lambda m: [Day(int(m[2]), MONTHS[m[1]], number(m[3]))],
    ),
    # 6 january 2027 · 6 january
    (
        rf"(?<!\d)(\d{{1,2}})(?:st|nd|rd|th)? ({EN})\b\.?(?:,? {YEAR})?",
        lambda m: [Day(int(m[1]), MONTHS[m[2]], number(m[3]))],
    ),
    # march-april 2024, march to april 2024: trang nguồn tiếng Anh ghi khoảng tháng, cả hai tháng cùng năm
    (
        rf"\b({EN})\.? ?(?:-|/|to|and|or|through|until) ?({EN})\.? {YEAR}",
        lambda m: [Day(None, MONTHS[m[i]], int(m[3])) for i in (1, 2)],
    ),
    # january 2027
    (rf"\b({EN})\.? {YEAR}", lambda m: [Day(None, MONTHS[m[1]], int(m[2]))]),
    # 01/2027
    (rf"(?<![\d/.])(\d{{1,2}}) ?/ ?{YEAR}(?!\d)", lambda m: [Day(None, int(m[1]), int(m[2]))]),
    # 15/01, ngày 5/1. Không có chữ "ngày" thì cần đủ hai chữ số để 3/4 (thang điểm) không thành ngày
    (
        r"(?:(?<=ngày )(\d{1,2})/(\d{1,2})|(?<![\d/.,])(\d\d)/(\d\d))(?![\d/]|[.,]\d)",
        lambda m: [Day(int(m[1] or m[3]), int(m[2] or m[4]), None)],
    ),
)
COMPILED = tuple((re.compile(pattern), build) for pattern, build in PATTERNS)


def readable(found: Day) -> bool:
    """Có năm mà tháng vô lý (vd. 01/31/2027) vẫn giữ: đó là một ngày viết sai, không được lặng lẽ bỏ qua."""
    return found.year is not None or (1 <= found.month <= 12 and 1 <= (found.day or 1) <= 31)


def read_days(text: str) -> list[Day]:
    """Mọi ngày, tháng đọc được, bỏ trùng, theo thứ tự kiểu viết."""
    rest, days = clean(text), []
    for pattern, build in COMPILED:

        def take(match: re.Match, build=build) -> str:
            days.extend(day for day in build(match) if readable(day))
            return " ; "

        rest = pattern.sub(take, rest)
    return list(dict.fromkeys(days))


def same_day(found: Day, iso: str) -> bool:
    """Ngày thiếu năm hoặc chỉ có tháng thì so phần đang có."""
    year, month, day = (int(part) for part in iso[:10].split("-"))
    return found.month == month and found.year in (None, year) and found.day in (None, day)
