"""Lưới kiểm ngày: ngày nào trong câu trả lời không có ở nguồn được trích thì ghi lại, chưa thay chữ.

Câu không trích nguồn nào thì so với mọi nguồn. eval/dateReader.py là bộ đọc riêng để đo, cố ý không dùng
chung với file này.
"""

import re
from datetime import date
from typing import Literal, NamedTuple

from chatbot.llm.prompt import status_block
from chatbot.schemas.chat import NumberedDoc

MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()
EN_MONTH = rf"({'|'.join(MONTHS)})[a-z]*\.?"
YEAR = r"(20\d\d)"
DAY_FIRST = re.compile(rf"(?<![\d/])(\d{{1,2}}) ?[/.-] ?(\d{{1,2}}) ?[/.-] ?{YEAR}(?!\d)")
YEAR_FIRST = re.compile(rf"(?<!\d){YEAR}-(\d\d)-(\d\d)(?!\d)")
VIETNAMESE = re.compile(rf"(?<!\d)(\d{{1,2}}) tháng (\d{{1,2}})(?!\d)(?:(?: năm|,|/)? ?{YEAR})?")
EN_DAY_FIRST = re.compile(rf"(?<!\d)(\d{{1,2}})(?:st|nd|rd|th)? {EN_MONTH}(?:,? {YEAR})?")
EN_MONTH_FIRST = re.compile(rf"\b{EN_MONTH} (\d{{1,2}})(?:st|nd|rd|th)?(?!\d)(?:,? {YEAR})?")
CITED = re.compile(r"\[(\d+)\]")
SENTENCE = re.compile(r"\n+|(?<=[.!?;])\s+")


class Day(NamedTuple):
    day: int
    month: int
    year: int | None


class WrongDay(NamedTuple):
    # otherSource: có ở nguồn khác nhưng không ở nguồn được trích. nowhere: không có ở đâu
    text: str
    kind: Literal["otherSource", "nowhere"]


def days_in(text: str) -> set[Day]:
    text = re.sub(r"[\u00a0\u2009\u202f]", " ", text.lower())
    found = {(m[1], m[2], m[3]) for m in DAY_FIRST.finditer(text)}
    found |= {(m[3], m[2], m[1]) for m in YEAR_FIRST.finditer(text)}
    found |= {(m[1], m[2], m[3]) for m in VIETNAMESE.finditer(text)}
    found |= {(m[1], MONTHS.index(m[2]) + 1, m[3]) for m in EN_DAY_FIRST.finditer(text)}
    found |= {(m[2], MONTHS.index(m[1]) + 1, m[3]) for m in EN_MONTH_FIRST.finditer(text)}
    return {Day(int(day), int(month), int(year) if year else None) for day, month, year in found}


def _known(found: Day, allowed: set[Day]) -> bool:
    return any(
        (found.day, found.month) == (day.day, day.month)
        and (not found.year or not day.year or found.year == day.year)
        for day in allowed
    )


def wrong_days(answer: str, question: str, docs: list[NumberedDoc], today: date) -> list[WrongDay]:
    by_source: dict[int, set[Day]] = {}
    for doc in docs:
        text = f"{doc.text}\n{status_block([doc], today)}"
        by_source[doc.n] = by_source.get(doc.n, set()) | days_in(text)
    # Người hỏi tự nêu ngày thì trợ lý được nhắc lại
    always = {Day(today.day, today.month, today.year)} | days_in(question)
    everything = always.union(*by_source.values())

    wrong = []
    for sentence in SENTENCE.split(answer):
        cited = [by_source[int(n)] for n in CITED.findall(sentence) if int(n) in by_source]
        allowed = always.union(*cited) if cited else everything
        for day in sorted(days_in(sentence), key=str):
            if not _known(day, allowed):
                kind = "otherSource" if _known(day, everything) else "nowhere"
                wrong.append(
                    WrongDay(f"{day.day:02}/{day.month:02}" + (f"/{day.year}" if day.year else ""), kind)
                )
    return wrong
