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
# Viết đủ từng tên tháng: "Marketing 2027" không phải tháng 3
EN_MONTH = (
    r"(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?"
    r"|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?"
)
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
# Chữ gần nhất phía trước cho biết ngày đó là gì. Hạn ("nhận hồ sơ tới 09/09/2027") thì phải có trong dữ liệu.
# Mốc model tính lùi để lập kế hoạch ("nên bắt đầu ôn từ 01/10/2026") và điểm số ("GPA 8/10") thì để yên
ABOUT = re.compile(
    r"(?P<claim>\b(?:(?<!chẳng )hạn|deadline|đóng|nộp|nhận (?:hồ sơ|đơn)|ứng tuyển|kết thúc)\b"
    # Gạch hoặc hai chấm rồi tới ngày luôn: "**Tên học bổng** – 09/09/2027"
    r"|\*\*[^*]+\*\*:?\s*[:–-]\s*(?=\W*$))"
    r"|(?P<other>\b(?:bắt đầu|chuẩn bị|ôn|thi|hoàn thành|hoàn tất|lên kế hoạch|dự kiến|kết quả|phỏng vấn"
    r"|gpa|ielts|toefl|điểm|sinh|cập nhật|(?:khai giảng|nhập học)(?=(?: vào| từ)?(?: ngày)?\W*$))\b)",
    re.IGNORECASE,
)
SUPPOSED = re.compile(r"\b(?:ví dụ|giả sử|chẳng hạn)\b", re.IGNORECASE)
SENTENCE_START = re.compile(r"(?:[!?;\n]|\.(?=\s))")
# Viết thiếu năm ("Hạn nộp: 09/09") hoặc chỉ có tháng ("Hạn nộp là tháng 9/2027")
NO_YEAR = re.compile(
    r"(?:(?<=ngày )|(?<=hạn )|(?<=trước )|(?<=đến )|(?<=tới )|(?<=là )|(?<=vào )|(?<=hoặc )|(?<=[:–-] ))"
    r"(\d{1,2})/(\d{1,2})(?![\d/.,]*\d)(?! (?:học phí|chi phí|số|mức|tổng))",
    re.IGNORECASE,
)
MONTH_ONLY = re.compile(r"(?<!\d )\btháng (\d{1,2})(?:/| năm |, ?| )(20\d\d)\b", re.IGNORECASE)
EN_MONTH_ONLY = re.compile(rf"\b{EN_MONTH},? {YEAR}\b", re.IGNORECASE)
# Tháng không kèm năm, chỉ tính khi đứng sau chữ chỉ mốc: "đến hết tháng 6", "until the end of June"
LOOSE_MONTH = re.compile(
    r"(?:(?<=hết )|(?<=đến )|(?<=tới )|(?<=cuối )|(?<=trước ))tháng (\d{1,2})"
    r"(?![\d/]|\.\d|,? ?(?:năm )?20\d\d)",
    re.IGNORECASE,
)
EN_LOOSE_MONTH = re.compile(
    rf"(?:(?<=end of )|(?<=late )|(?<=early )|(?<=mid )|(?<=until )|(?<=till )|(?<=through )|(?<=before )"
    rf"|(?<=by )){EN_MONTH}(?!,? ?\d)\b",
    re.IGNORECASE,
)
UNKNOWN_DAY = "ngày ghi trên trang chính thức"


class Day(NamedTuple):
    day: int
    month: int
    year: int | None


class WrongDay(NamedTuple):
    # otherSource: có ở nguồn khác nhưng không ở nguồn được trích. nowhere: không có ở đâu
    text: str
    kind: Literal["otherSource", "nowhere"]


class Place(NamedTuple):
    start: int
    end: int
    day: Day


def _month(text: str) -> int:
    return int(text) if text.isdigit() else MONTHS.index(text[:3].lower()) + 1


def _day(match: re.Match, order: tuple[int, int, int]) -> Day:
    day, month, year = (match[place] for place in order)
    return Day(int(day), _month(month), int(year) if year else None)


def days_in(text: str) -> set[Day]:
    text = ODD_SPACE.sub(" ", text)
    return {_day(match, order) for pattern, order in STYLES for match in pattern.finditer(text)}


def is_known(found: Day, allowed: set[Day]) -> bool:
    return any(
        (found.day, found.month) == (day.day, day.month)
        and (not found.year or not day.year or found.year == day.year)
        for day in allowed
    )


def _month_places(text: str) -> list[Place]:
    """Tháng ghi không kèm ngày, coi như ngày 0: "tháng 9/2027", "September 2027"."""
    return [
        Place(match.start(), match.end(), Day(0, _month(match[1]), int(match[2])))
        for pattern in (MONTH_ONLY, EN_MONTH_ONLY)
        for match in pattern.finditer(text)
    ]


def _months_in(text: str) -> set[Day]:
    return {place.day for place in _month_places(ODD_SPACE.sub(" ", text))}


def with_months(days: set[Day]) -> set[Day]:
    """Biết ngày 15/09/2027 thì "tháng 9/2027" cũng có chỗ dựa."""
    return days | {Day(0, day.month, day.year) for day in days}


def day_places(text: str) -> list[Place]:
    """Mọi ngày và tháng trong câu kèm vị trí. Tháng nằm trong một ngày đầy đủ thì chỉ tính ngày đó."""
    days = [
        Place(match.start(), match.end(), _day(match, order))
        for pattern, order in STYLES
        for match in pattern.finditer(text)
    ]
    loose = [
        Place(match.start(), match.end(), Day(0, _month(match[1]), None))
        for pattern in (LOOSE_MONTH, EN_LOOSE_MONTH)
        for match in pattern.finditer(text)
    ]
    months = [
        month
        for month in [*_month_places(text), *loose]
        if not any(day.start < month.end and month.start < day.end for day in days)
    ]
    return sorted(days + months, key=lambda place: place.start)


def known_days(request: ChatRequest, docs: list[NumberedDoc], today: date) -> set[Day]:
    """Ngày có chỗ dựa: trong tài liệu, trong lời của hai bên từ đầu cuộc trò chuyện, hoặc là hôm nay."""
    said = [request.message, *(turn.content for turn in request.history)]
    texts = [*said, *(doc.text for doc in docs), status_block(docs, today)]
    days = {Day(today.day, today.month, today.year)}.union(*map(days_in, texts))
    return with_months(days).union(*map(_months_in, texts))


def _claimed(before: str) -> bool:
    """Chữ gần nhất phía trước, trong cùng câu, có nói đây là hạn nộp không."""
    sentence = before[max((m.end() for m in SENTENCE_START.finditer(before)), default=0) :]
    about = list(ABOUT.finditer(sentence))
    return bool(about) and about[-1].lastgroup == "claim"


def without_unknown_days(line: str, known: set[Day]) -> str:
    """Thay hạn nộp không có ở đâu trong dữ liệu. Ngày viết kiểu nào cũng xét, dù trước nó còn ngày khác."""
    if SUPPOSED.search(line):
        return line
    line = ODD_SPACE.sub(" ", line)
    readers = [
        *((pattern, lambda match, order=order: _day(match, order)) for pattern, order in STYLES),
        (NO_YEAR, lambda match: Day(int(match[1]), int(match[2]), None)),
        (MONTH_ONLY, lambda match: Day(0, int(match[1]), int(match[2]))),
    ]
    for pattern, read in readers:

        def checked(match: re.Match, read=read) -> str:
            is_strange = _claimed(match.string[: match.start()]) and not is_known(read(match), known)
            return UNKNOWN_DAY if is_strange else match[0]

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
            if not is_known(day, allowed):
                kind = "otherSource" if is_known(day, everything) else "nowhere"
                wrong.append(
                    WrongDay(f"{day.day:02}/{day.month:02}" + (f"/{day.year}" if day.year else ""), kind)
                )
    return wrong
