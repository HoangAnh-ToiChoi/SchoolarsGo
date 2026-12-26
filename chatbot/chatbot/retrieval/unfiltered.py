"""Điều kiện có trong câu hỏi tìm danh sách mà bộ lọc chưa giữ.

Danh sách và con số do code viết chỉ đúng khi mọi điều được hỏi đã nằm trong bộ lọc. "Học bổng nào có trợ cấp
hằng tháng?" không có bộ lọc nào, đếm ra cả 386 học bổng rồi nói là khớp thì sai.
"""

import re
from calendar import monthrange
from datetime import date

from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.question_kind import asks_soonest
from chatbot.retrieval.regions import COUNTRY_NAMES, PEOPLE_OF, SHORT_NAMES
from chatbot.schemas.chat import Filters, Understanding

DEGREE_OF = {
    **dict.fromkeys(("bachelor", "bachelors", "bsc", "undergraduate"), "Bachelor"),
    **dict.fromkeys(("master", "masters", "msc"), "Master"),
    **dict.fromkeys(("phd", "doctoral"), "PhD"),
}
# Nói tới bậc học mà chưa rõ là bậc nào
ANY_DEGREE = frozenset("graduate postgraduate college university universities institute school".split())
# Không bộ lọc nào giữ được những điều này
NEVER = frozenset(
    "annual best cost fee fees free llm living mba monthly new nominated partial stipend tuition "
    "updated".split()
)
# "English" thường là ngôn ngữ giảng dạy
PLACES = (SHORT_NAMES | PEOPLE_OF) - {"overseas", "english"}
# "Besides Japan", "outside Europe": không điền nước đó, và không bộ lọc nào loại nó ra được
EXCLUDES = re.compile(
    r"\b(?:besides|except(?:ing)?|excluding|apart from|aside from|other than|outside|without|instead of"
    r"|rather than|not)\b"
)
EUROPEAN = re.compile(r"\bEuropean\b(?! union)", re.IGNORECASE)
SCORES = {"ielts": "maxIelts", "gpa": "maxGpa"}
SCORE = re.compile(r"\b(ielts|gpa) (?:of |score )?(\d(?:\.\d+)?)(?![\d./])", re.IGNORECASE)
MAX_GPA = 4
TIMES = frozenset(
    "tomorrow week weeks month january february march april june july august september october november "
    "december jan feb mar apr jun jul aug sep sept oct nov dec monday tuesday wednesday thursday friday "
    "saturday sunday".split()
)
MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()
MONTH = re.compile(
    r"(?:\b(before|by|until|after|from|since|between) )?"
    r"\b(Jan(?:uary)?|Feb(?:ruary)?|March|Mar|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?"
    r"|Nov(?:ember)?|Dec(?:ember)?)\b(?: (20\d\d))?"
)
ABOUT_DEADLINE = re.compile(r"\b(?:deadlines?|clos\w+|due|expir\w+|end(?:s|ing)?)\b", re.IGNORECASE)
# "May" viết hoa giữa câu là tháng 5, viết thường là động từ
MAY = re.compile(r"(?<=\s)May\b")
EVERY_YEAR = re.compile(r"\b(?:all|any|every|whole) years?\b")
YEAR = re.compile(r"\b20\d\d\b")
# Danh sách vốn xếp theo hạn gần nhất, nên hỏi "sắp hết hạn" không cần bộ lọc
ORDERED = frozenset("earlier earliest last late later latest".split())


def _found_places(text: str) -> set[str]:
    """Tên nước và vùng trong câu tiếng Anh. Tên dài trước, để "South Korea" không bị đọc thành "Korea"."""
    text, found = EUROPEAN.sub("Europe", text), set()
    for name, pattern in COUNTRY_NAMES:
        text, count = pattern.subn(" ", text)
        if count:
            found.add(name)
    return found


def _lost_month(query: str, today: date) -> dict[str, date]:
    """ "February deadline" mà bộ lọc không có ngày: tháng đó của năm được hỏi, hoặc lần tới gần nhất."""
    months = MONTH.findall(query)
    if len(months) != 1 or not ABOUT_DEADLINE.search(query):
        return {}
    preposition, name, year = months[0]
    if preposition:
        return {}
    month = MONTHS.index(name[:3].lower()) + 1
    year = int(year) if year else today.year + (month < today.month)
    return {
        "deadlineAfter": date(year, month, 1),
        "deadlineBefore": date(year, month, monthrange(year, month)[1]),
    }


def with_lost_filters(understanding: Understanding, today: date) -> Understanding:
    """Điền nước, bậc học, điểm, tháng mà câu tiếng Anh có ghi nhưng bộ lọc bỏ trống. Đo ở probeV2PartD: rơi
    "European" và "February" thì đếm ra 249 học bổng thay vì 45. Có hai nước thì để nguyên."""
    filters, lost = understanding.filters, {}
    places = _found_places(understanding.queryEn)
    is_excluded = bool(EXCLUDES.search(plain(understanding.queryEn)))
    if not filters.country and len(places) == 1 and not is_excluded:
        lost["country"] = places.pop()
    said = set(words(plain(understanding.queryEn)))
    degrees = {DEGREE_OF[word] for word in said & DEGREE_OF.keys()}
    if not filters.degree and len(degrees) == 1:
        lost["degree"] = degrees.pop()
    for name, score in SCORE.findall(understanding.queryEn):
        field = SCORES[name.lower()]
        # GPA thang 10 hay 100 thì chưa so được với cột điểm thang 4
        if getattr(filters, field) is None and (field != "maxGpa" or float(score) <= MAX_GPA):
            lost[field] = float(score)
    if not (filters.deadlineAfter or filters.deadlineBefore):
        lost |= _lost_month(understanding.queryEn, today)
    return understanding.model_copy(update={"filters": filters.model_copy(update=lost)})


def _unfiltered_degrees(said: set[str], degree: str | None) -> set[str]:
    if not degree:
        return said & (DEGREE_OF.keys() | ANY_DEGREE)
    return {word for word in said if DEGREE_OF.get(word, degree) != degree}


def _unfiltered_times(understanding: Understanding, said: set[str], this_year: int) -> set[str]:
    filters, query = understanding.filters, understanding.queryEn
    if filters.deadlineAfter or filters.deadlineBefore:
        return set()
    left = said & TIMES
    if not asks_soonest(understanding):
        left |= said & ORDERED
    # Dữ liệu hầu hết là của năm nay và năm sau, nên hỏi "học bổng năm 2027" không loại bớt gì
    left |= {year for year in YEAR.findall(query) if not this_year <= int(year) <= this_year + 1}
    return left | set(EVERY_YEAR.findall(plain(query))) | set(MAY.findall(query))


def unfiltered(understanding: Understanding, this_year: int) -> set[str]:
    """Các chữ đòi một điều kiện mà bộ lọc không giữ. Rỗng thì danh sách SQL đúng là thứ được hỏi."""
    filters: Filters = understanding.filters
    said = set(words(plain(understanding.queryEn))) - set(words(plain(filters.country or "")))
    left = said & NEVER | _unfiltered_degrees(said, filters.degree)
    left |= set(EXCLUDES.findall(plain(understanding.queryEn)))
    if not filters.country:
        left |= said & PLACES
    left |= {word for word, field in SCORES.items() if word in said and getattr(filters, field) is None}
    return left | _unfiltered_times(understanding, said, this_year)
