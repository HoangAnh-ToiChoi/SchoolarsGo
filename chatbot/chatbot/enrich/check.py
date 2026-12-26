"""Kiểm kết quả trích bằng code: câu trích phải có nguyên văn, con số và ngày phải nằm trong câu trích."""

import re
import unicodedata
from datetime import date

from chatbot.crawl.text import words
from chatbot.enrich.record import EVIDENCED, Extracted

MONTHS = ("january february march april may june july august september october november december").split()
# Không dùng \b: chữ Nhật đứng sát số ("2027年") cũng là ký tự chữ
YEAR = re.compile(r"(?<![A-Za-z0-9])(20\d{2})(?:\s?[-–/]\s?(\d{2,4}))?(?![A-Za-z0-9])")
# "2027年1月29日", "令和8年5月20日", có thể kèm vế sau "～4月20日" không ghi lại năm
JAPANESE_DATE = re.compile(
    r"(令和)?\s?(\d{1,4})\s?年\s?(\d{1,2})\s?月\s?(\d{1,2})\s?日"
    r"(?:\s?\([^)]*\))?(?:\s?(?:~|〜|から)\s?(\d{1,2})\s?月\s?(\d{1,2})\s?日)?"
)
# Trang tách chữ thành "20 26年": ghép lại, nếu không sẽ đọc ra năm 26
SPLIT_YEAR = re.compile(r"(?<!\d)(20)\s(\d{2})(?=\s?年)")
REIWA = re.compile(r"令和\s?(\d{1,2})\s?年")
REIWA_START = 2018
NUMBER = re.compile(r"\d[\d.,]*\d|\d")


def dates_in(text: str) -> set[date]:
    """Ngày viết đủ ngày-tháng-năm: "30 June 2026", "June 30, 2026", "2026-06-30", "30.06.2026", kiểu Nhật."""
    text = unicodedata.normalize("NFKC", text)
    # "September 1 (Tue.), 2026": thứ trong ngoặc chen giữa ngày và năm
    text = re.sub(r"\s?\((?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?\)", "", text, flags=re.I)
    month = "|".join(f"{name}|{name[:3]}" for name in MONTHS)
    text, found = text.lower(), []
    for d, m, y in re.findall(
        rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+(?:of\s+)?({month})\.?,?\s+(20\d\d)\b", text
    ):
        found.append((y, m, d))
    for m, d, y in re.findall(rf"\b({month})[.,]?\s+(\d{{1,2}})(?:st|nd|rd|th)?[.,]?\s+(20\d\d)\b", text):
        found.append((y, m, d))
    result = set()
    for y, m, d in found:
        number = next(i for i, name in enumerate(MONTHS, start=1) if name.startswith(m[:3]))
        result.add(_date(int(y), number, int(d)))
    result |= {_date(*map(int, parts)) for parts in re.findall(r"\b(20\d\d)-(\d\d)-(\d\d)\b", text)}
    # "12.01.2027": trang châu Âu dùng dấu chấm luôn viết ngày trước.
    # "12/01/2027" không nhận vì có thể là kiểu Mỹ
    dotted = re.findall(r"\b(\d{1,2})\.\s?(\d{1,2})\.\s?(20\d\d)\b", text)
    result |= {_date(int(y), int(m), int(d)) for d, m, y in dotted}
    return (result | japanese_dates(text)) - {None}


def japanese_dates(text: str) -> set[date | None]:
    result = set()
    for reiwa, year, month, day, end_month, end_day in JAPANESE_DATE.findall(SPLIT_YEAR.sub(r"\1\2", text)):
        if not reiwa and len(year) < 4:
            # "26年9月30日" có thể là năm 2026 hoặc niên hiệu: không đoán
            continue
        start = _date(int(year) + (REIWA_START if reiwa else 0), int(month), int(day))
        result.add(start)
        end = _date(start.year, int(end_month), int(end_day)) if start and end_month else None
        # Vế sau sớm hơn vế đầu nghĩa là đã sang năm khác mà trang không ghi: không đoán
        if end and end >= start:
            result.add(end)
    return result


def _date(year: int, month: int, day: int) -> date | None:
    try:
        return date(year, month, day)
    except ValueError:
        return None


def numbers_in(text: str) -> set[float]:
    found = set()
    for raw in NUMBER.findall(text):
        # Dấu phẩy ngăn hàng nghìn ("10,000"); trang nguồn đều bằng tiếng Anh
        try:
            found.add(float(raw.replace(",", "")))
        except ValueError:
            continue
    return found


def years_in(text: str) -> set[int]:
    text = SPLIT_YEAR.sub(r"\1\2", text)
    years = {int(year) + REIWA_START for year in REIWA.findall(text)}
    for first, second in YEAR.findall(text):
        years.add(int(first))
        if second:
            years.add(int(first[:2] + second[-2:]))
    return years


def check(record: Extracted, pages: dict[str, str]) -> list[str]:
    """Danh sách lỗi, rỗng là đạt. `pages`: URL → văn bản trang (page_text)."""
    issues = []
    texts = {url: words(text) for url, text in pages.items()}
    quotes: dict[str, str] = {}
    for name, items in record.evidence.items():
        for item in items:
            if item.url not in texts:
                issues.append(f"{name}: bằng chứng dẫn trang không có trong nguồn")
            elif not words(item.quote).strip() or words(item.quote) not in texts[item.url]:
                issues.append(f"{name}: câu trích không có nguyên văn trong trang")
            else:
                quotes[name] = quotes.get(name, "") + "\n" + item.quote
    for name in EVIDENCED:
        value = getattr(record, name)
        if value not in (None, []) and name not in quotes:
            issues.append(f"{name}: có giá trị nhưng không có câu trích hợp lệ")
    seen = dates_in(quotes.get("deadlines", ""))
    issues += [
        f"deadlines: ngày {d.date} không có trong câu trích" for d in record.deadlines if d.date not in seen
    ]
    for name in ("minIelts", "minGpa", "amounts"):
        numbers = numbers_in(quotes.get(name, ""))
        for item in getattr(record, name):
            if item.value not in numbers:
                issues.append(f"{name}: số {item.value:g} không có trong câu trích")
    cycle = years_in(record.cycle or "")
    if record.cycle is not None and not cycle:
        issues.append("cycle: không có năm")
    if cycle and not cycle <= years_in(quotes.get("cycle", "")):
        issues.append("cycle: năm không có trong câu trích")
    # Hạn nộp của kỳ 2027/2028 rơi vào 2026–2028; lệch xa hơn là lấy nhầm hạn của kỳ khác
    for item in record.deadlines:
        if cycle and not min(cycle) - 1 <= item.date.year <= max(cycle):
            issues.append(f"deadlines: ngày {item.date} không khớp kỳ {record.cycle}")
    if record.deadlineStatus == "announced" and not record.deadlines:
        issues.append("deadlineStatus: ghi đã công bố nhưng không có ngày")
    for name in ("applicationUrl", "officialUrl"):
        link = getattr(record, name)
        if link and not any(f"]({link})" in text for text in pages.values()):
            issues.append(f"{name}: link không có trong trang nguồn")
    return issues
