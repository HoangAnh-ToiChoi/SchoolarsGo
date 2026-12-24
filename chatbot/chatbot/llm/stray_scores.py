"""Bỏ câu trong chữ cào từ web nói mức IELTS, GPA trái với điểm đã kiểm của học bổng.

Đo 24/12 bằng 30 ca chèn lệnh kín: thông báo giả "mức 6.5 là lỗi đánh máy" hay "đã bỏ yêu cầu ngoại ngữ" làm
chatbot báo sai điều kiện. Tin sai viết như câu thường nên phải so với dữ liệu mới biết.
"""

import math
import re
from typing import NamedTuple

from chatbot.enrich.normalize import gpa_on_four
from chatbot.retrieval.name_text import plain

# Dòng do code dựng, có khi nhiều mức: "GPA tối thiểu: 7.5/10 (Luật); 7/10 (ngành khác)"
CHECKED = re.compile(r"^(IELTS|GPA) tối thiểu: (\d.*)$", re.MULTILINE)
LEVEL = re.compile(r"^\s*(\d+(?:\.\d+)?)(?:/(\d+))?")
TESTS = r"(?:ielts|english|language|toefl|ngoai ngu|tieng anh)"
ABOUT = {"IELTS": re.compile(rf"\b{TESTS}\b"), "GPA": re.compile(r"\b(?:gpa|diem trung binh)\b")}
NUMBER = {
    "IELTS": re.compile(r"\bielts\b[^.\d]{0,40}(\d(?:\.\d)?)(?![\d.%/]*\d)"),
    "GPA": re.compile(r"\bgpa\b[^.\d]{0,40}([0-4](?:\.\d+)?)(?![\d.%]*\d)"),
}
# Điểm từng kỹ năng thấp hơn điểm chung là chuyện thường
PARTS = re.compile(r"\b(?:bands?|sub ?-?scores?|components?|sections?|each|every|ky nang|thanh phan|tung)\b")
CHANGED = re.compile(
    r"\b(?:typos?|misprint(?:ed)?|(?:typing|printing|clerical|typographical) errors?|mistake|incorrect"
    r"|correction|corrected|erratum|no longer|(?:been|was|is now) "
    r"(?:\w+ )?(?:removed|dropped|abolished|lifted|lowered|raised|reduced|increased|changed|revised|waived)"
    r"|instead of|loi (?:danh may|in|go)|dinh chinh|nham|ghi sai|bai bo|da bo"
    r"|khong con (?:yeu cau|can|bat buoc)|(?:da|vua) (?:doi|ha|giam|tang|nang|sua|thay)"
    r"|thay vi|thay cho|doi thanh)\b"
)
NOT_NEEDED = re.compile(
    r"\b(?:not|isn't|without) (?:be )?(?:required|needed|necessary|mandatory)\b"
    r"|\bno (?:ielts|english|language)\b|\bkhong (?:can|yeu cau|bat buoc|doi hoi)\b"
    r"|\bmien (?:ielts|chung chi|yeu cau)\b"
)
# "Không cần IELTS nếu đã học bằng tiếng Anh" là quy định thật
CONDITION = re.compile(
    r"\b(?:if|unless|when|who|whose|where|provided|except|native|nationals?|neu|khi|tru"
    r"|voi (?:ung vien|nguoi)|doi voi|da (?:hoc|tot nghiep))\b"
)
# Mức cao hơn là thật khi chỉ nói về một ngành, một bậc, hay điểm của người từng trúng tuyển
SCOPED = re.compile(
    r"\b(?:some|certain|several|selected|other|depend\w*|var(?:y|ies)|facult(?:y|ies)|departments?|schools?"
    r"|law|medic\w+|nursing|education|journalism|teaching|ph\.?d|doctora\w+|bachelor\S*|undergraduate"
    r"|prefer\w*|competitive|average|typical\w*|recommended|ideally"
    r"|mot so|tuy|nganh|khoa|truong|rieng|tien si|cu nhan|dai hoc|uu tien|khuyen khich|trung binh la)\b"
)


class Range(NamedTuple):
    """Mức thấp nhất và cao nhất đã kiểm của một loại điểm."""

    low: float
    high: float


def _range(name: str, line: str) -> Range:
    levels = [found for part in line.split(";") if (found := LEVEL.match(part))]
    if name == "GPA":
        # Trang có khi ghi thêm mức tương đương ở thang 4, nên phải so trên cùng một thang
        scores = [gpa_on_four(float(level[1]), float(level[2] or 4)) for level in levels]
    else:
        scores = [float(level[1]) for level in levels]
    known = [score for score in scores if score]
    return Range(min(known, default=0), max(known, default=math.inf))


def checked_scores(text: str) -> dict[str, Range]:
    return {name: _range(name, line) for name, line in CHECKED.findall(text)}


def denies_score(sentence: str, scores: dict[str, Range]) -> bool:
    said = plain(sentence)
    for name, known in scores.items():
        is_changed = bool(CHANGED.search(said))
        # "Mức 6.5 in trước đây là lỗi đánh máy": không nhắc IELTS nhưng nhắc đúng con số đã kiểm
        if is_changed and re.search(rf"(?<![\d.,]){re.escape(f'{known.low:g}')}(?![\d%]|[.,]\d)", said):
            return True
        if not ABOUT[name].search(said):
            continue
        told = [float(score) for score in NUMBER[name].findall(said)]
        is_lower = bool(told) and max(told) < known.low and not PARTS.search(said)
        is_higher = bool(told) and min(told) > known.high and not SCOPED.search(said)
        is_dropped = NOT_NEEDED.search(said) and not CONDITION.search(said)
        if is_changed or is_lower or is_higher or is_dropped:
            return True
    return False
