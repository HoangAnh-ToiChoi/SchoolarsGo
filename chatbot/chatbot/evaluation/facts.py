"""Đúng thông tin cần hỏi, chấm bằng máy: giá trị trong `facts` của goldset có mặt trong câu trả lời không.

Áp cho câu có ngày / điểm / phạm vi tài trợ kiểm được. Câu trả lời phải dựa trên đúng học bổng
(có trong nguồn) và chứa đủ mọi giá trị. Điểm yếu: câu liệt kê nhiều học bổng có thể chứa giá trị đúng một
cách tình cờ, nên đọc cùng điểm của giám khảo.
"""

import re
from datetime import date

from chatbot.enrich.normalize import gpa_on_four

COVERAGE = {
    "Full": ("toàn phần", "full"),
    "Partial": ("bán phần", "partial"),
    "Tuition": ("học phí", "tuition"),
}
CHECKED = ("deadline", "min_gpa", "min_ielts", "coverage")
DAY = re.compile(r"\b(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})\b")
ISO = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")
VI_DAY = re.compile(r"(\d{1,2})\s*tháng\s*(\d{1,2})(?:\s*năm|,)?\s*(\d{4})")
NUMBER = re.compile(r"(?<![\d.,/])\d(?:[.,]\d+)?(?![\d/]|[.,]\d)")
# "8/10", "75/100": trang nguồn ghi thang khác, `facts` thì đã quy về thang 4
SCORE = re.compile(r"(?<![\d/])(\d+(?:[.,]\d+)?) ?/ ?(\d+(?:[.,]\d+)?)(?![\d/])")


def dates_in(text: str) -> set[tuple[int, int, int]]:
    found = {(int(y), int(m), int(d)) for pattern in (DAY, VI_DAY) for d, m, y in pattern.findall(text)}
    return found | {(int(y), int(m), int(d)) for y, m, d in ISO.findall(text)}


def _on_four(found: re.Match) -> str:
    score, scale = (float(part.replace(",", ".")) for part in found.groups())
    return f" {gpa_on_four(score, scale) or ''} "


def has_value(answer: str, field: str, value) -> bool:
    text = answer.lower()
    if field == "deadline":
        wanted = date.fromisoformat(value)
        return (wanted.year, wanted.month, wanted.day) in dates_in(text)
    if field == "coverage":
        return any(word in text for word in COVERAGE.get(value, (value.lower(),)))
    if field == "min_gpa":
        text = SCORE.sub(_on_four, text)
    # "3.5/4.0": thang điểm đứng sau dấu gạch chéo không phải giá trị
    numbers = {float(n.replace(",", ".")) for n in NUMBER.findall(re.sub(r"/\s*4(?:[.,]0+)?\b", " ", text))}
    return float(value) in numbers


def fact_score(item: dict, answer: str, source_ids: set[str]) -> bool | None:
    """None: câu không có giá trị kiểm được bằng máy (không vào mẫu số)."""
    facts = [fact for fact in item.get("facts", []) if fact["field"] in CHECKED and fact["value"] is not None]
    if not facts or item["expectRefusal"]:
        return None
    return all(
        fact["scholarshipId"] in source_ids and has_value(answer, fact["field"], fact["value"])
        for fact in facts
    )
