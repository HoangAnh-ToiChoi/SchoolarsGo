"""Kiểm ngày trong câu trả lời bằng code.

- Hạn nộp không có ở đâu trong dữ liệu là model tự nghĩ ra: thay chữ trước khi gửi (`without_unknown_days`).
- Ngày có ở nguồn khác nhưng không ở nguồn được trích thì chỉ ghi lại để theo dõi (`wrong_days`).

eval/dateReader.py là bộ đọc riêng để đo, cố ý không dùng chung với file này.
"""

import re
from datetime import date
from typing import Literal, NamedTuple

from chatbot.llm.prompt import status_block
from chatbot.schemas.chat import ChatRequest, NumberedDoc

MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()
EN_MONTH = rf"({'|'.join(MONTHS)})[a-z]*\.?"
YEAR = r"(20\d\d)"
# Mỗi kiểu viết ngày kèm vị trí của ngày, tháng, năm
STYLES = [
    (re.compile(pattern, re.IGNORECASE), order)
    for pattern, order in (
        (rf"(?<![\d/])(\d{{1,2}}) ?[/.-] ?(\d{{1,2}}) ?[/.-] ?{YEAR}(?!\d)", (1, 2, 3)),
        (rf"(?<!\d){YEAR}-(\d\d)-(\d\d)(?!\d)", (3, 2, 1)),
        (rf"(?<!\d)(\d{{1,2}}) tháng (\d{{1,2}})(?!\d)(?:(?: năm|,|/)? ?{YEAR})?", (1, 2, 3)),
        (rf"(?<!\d)(\d{{1,2}})(?:st|nd|rd|th)? {EN_MONTH}(?:,? {YEAR})?", (1, 2, 3)),
        (rf"\b{EN_MONTH} (\d{{1,2}})(?:st|nd|rd|th)?(?!\d)(?:,? {YEAR})?", (2, 1, 3)),
    )
]
ODD_SPACE = re.compile(r"[\u00a0\u2009\u202f]")
CITED = re.compile(r"\[(\d+)\]")
SENTENCE = re.compile(r"\n+|(?<=[.!?;])\s+")
# "Hạn nộp là 09/09/2027". Ngày do model tính lùi để lập kế hoạch ("nên bắt đầu từ 01/10") thì để yên
CLAIMED = re.compile(r"(?<!chẳng )\b(?:hạn|deadline|đóng)\b[^\d.;!?]{0,40}$", re.IGNORECASE)
SUPPOSED = re.compile(r"\b(?:ví dụ|giả sử|chẳng hạn)\b", re.IGNORECASE)
UNKNOWN_DAY = "ngày ghi trên trang chính thức"


class Day(NamedTuple):
    day: int
    month: int
    year: int | None


class WrongDay(NamedTuple):
    # otherSource: có ở nguồn khác nhưng không ở nguồn được trích. nowhere: không có ở đâu
    text: str
    kind: Literal["otherSource", "nowhere"]


def _day(match: re.Match, order: tuple[int, int, int]) -> Day:
    day, month, year = (match[place] for place in order)
    number = int(month) if month.isdigit() else MONTHS.index(month.lower()) + 1
    return Day(int(day), number, int(year) if year else None)


def days_in(text: str) -> set[Day]:
    text = ODD_SPACE.sub(" ", text)
    return {_day(match, order) for pattern, order in STYLES for match in pattern.finditer(text)}


def _known(found: Day, allowed: set[Day]) -> bool:
    return any(
        (found.day, found.month) == (day.day, day.month)
        and (not found.year or not day.year or found.year == day.year)
        for day in allowed
    )


def known_days(request: ChatRequest, docs: list[NumberedDoc], today: date) -> set[Day]:
    """Ngày có chỗ dựa: trong tài liệu, trong lời của hai bên từ đầu cuộc trò chuyện, hoặc là hôm nay."""
    said = [request.message, *(turn.content for turn in request.history)]
    texts = [*said, *(doc.text for doc in docs), status_block(docs, today)]
    return {Day(today.day, today.month, today.year)}.union(*map(days_in, texts))


def without_unknown_days(line: str, known: set[Day]) -> str:
    if SUPPOSED.search(line):
        return line
    line = ODD_SPACE.sub(" ", line)
    for pattern, order in STYLES:

        def checked(match: re.Match, order=order) -> str:
            claimed = CLAIMED.search(match.string[: match.start()])
            return UNKNOWN_DAY if claimed and not _known(_day(match, order), known) else match[0]

        line = pattern.sub(checked, line)
    return line.replace(f"ngày {UNKNOWN_DAY}", UNKNOWN_DAY)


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
