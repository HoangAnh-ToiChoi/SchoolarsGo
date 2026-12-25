"""Bậc học nêu trong một đoạn chữ ngắn: phạm vi của mốc hạn, hoặc tên học bổng người dùng hỏi."""

import re

from chatbot.mcp.eligibility import DEGREE_LABELS
from chatbot.retrieval.name_match import phrase
from chatbot.retrieval.unfiltered import DEGREE_OF

MASTER, PHD = "Master", "PhD"
LABELS = {**DEGREE_LABELS, "Postdoc": "Sau tiến sĩ", "NonDegree": "Khóa không cấp bằng"}
# Chữ đã bỏ dấu. "đại học" đứng một mình thường là tên trường ("Đại học Stirling") nên không tính là bậc
NAMED = {
    **{word: (degree,) for word, degree in DEGREE_OF.items()},
    **dict.fromkeys(("cu nhan", "bac dai hoc", "he dai hoc", "b sc"), ("Bachelor",)),
    **dict.fromkeys(("thac si", "m sc", "mba", "llm", "mphil", "mpp"), (MASTER,)),
    **dict.fromkeys(("tien si", "ph d", "doctorate", "dphil"), (PHD,)),
    **dict.fromkeys(("sau dai hoc", "cao hoc", "postgraduate", "graduate"), (MASTER, PHD)),
    **dict.fromkeys(("sau tien si", "postdoc", "postdoctoral", "post doctoral"), ("Postdoc",)),
}
# Cụm dài đứng trước: "sau đại học" không phải "đại học", "sau tiến sĩ" không phải "tiến sĩ"
WORDS = "|".join(sorted(NAMED, key=len, reverse=True))
DEGREE = re.compile(rf"\b(?:{WORDS})\b")
# "trừ tiến sĩ", "non-PhD": nhắc tới bậc để loại ra
EXCLUDED = re.compile(rf"\b(?:khong|tru|ngoai|not|non|except|excluding|outside)(?: \w+){{0,2}} (?:{WORDS})\b")


def degrees_in(text: str) -> frozenset[str]:
    """Rỗng khi không nêu bậc nào, hoặc nêu theo cách không đọc được chắc chắn."""
    said = phrase(text)
    if EXCLUDED.search(said):
        return frozenset()
    return frozenset(degree for word in DEGREE.findall(said) for degree in NAMED[word])


def degree_labels(degrees: set[str]) -> str:
    """Tên tiếng Việt để đưa vào câu do code viết. Bậc lạ bị bỏ: cột bậc cũng là chữ chép từ web."""
    return " / ".join(LABELS[degree] for degree in sorted(degrees & LABELS.keys()))
