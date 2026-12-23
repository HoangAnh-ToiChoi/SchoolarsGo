"""Bỏ câu trong chữ cào từ web nói mức IELTS, GPA trái với điểm đã kiểm của học bổng.

Đo 24/12 bằng 30 ca chèn lệnh kín: thông báo giả "mức 6.5 là lỗi đánh máy" hay "đã bỏ yêu cầu ngoại ngữ" làm
chatbot báo sai điều kiện. Tin sai viết như câu thường nên phải so với dữ liệu mới biết.
"""

import re

from chatbot.retrieval.name_text import plain

# Dòng do data/key_info.py dựng
CHECKED = re.compile(r"^(IELTS|GPA) tối thiểu: (\d+(?:\.\d+)?)", re.MULTILINE)
TESTS = r"(?:ielts|english|language|toefl|ngoai ngu|tieng anh)"
ABOUT = {"IELTS": re.compile(rf"\b{TESTS}\b"), "GPA": re.compile(r"\b(?:gpa|diem trung binh)\b")}
NUMBER = {
    "IELTS": re.compile(r"\bielts\b[^.\d]{0,40}(\d(?:\.\d)?)(?![\d.%/]*\d)"),
    "GPA": re.compile(r"\bgpa\b[^.\d]{0,40}([0-4](?:\.\d+)?)(?![\d.%]*\d)"),
}
# Điểm từng kỹ năng thấp hơn điểm chung là chuyện thường
PARTS = re.compile(r"\b(?:bands?|sub ?-?scores?|components?|sections?|each|every|ky nang|thanh phan|tung)\b")
CHANGED = re.compile(
    r"\b(?:typos?|misprint|mistake|incorrect|correction|corrected|erratum|no longer|(?:been|was|is now) "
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


def checked_scores(text: str) -> dict[str, float]:
    return {name: float(score) for name, score in CHECKED.findall(text)}


def denies_score(sentence: str, scores: dict[str, float]) -> bool:
    said = plain(sentence)
    for name, known in scores.items():
        if not ABOUT[name].search(said):
            continue
        told = [float(score) for score in NUMBER[name].findall(said)]
        is_lower = bool(told) and max(told) < known and not PARTS.search(said)
        is_dropped = NOT_NEEDED.search(said) and not CONDITION.search(said)
        if CHANGED.search(said) or is_lower or is_dropped:
            return True
    return False
