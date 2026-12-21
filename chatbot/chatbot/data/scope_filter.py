"""Bản ghi trong bảng scholarships nhưng không phải học bổng (bài hướng dẫn visa, khóa học, quỹ cho tổ chức).

Ingestion cào cả các bài này; chatbot trả chúng như học bổng (A7: "Australia Student Visa Guide" ra làm
học bổng IELTS 6.0). Luật theo tiêu đề, giữ hẹp để không loại nhầm học bổng thật: "Fully Funded",
"Funding", "Fellowship" không bị loại.
"""

import re

from chatbot.schemas.data import ScholarshipRow

NOT_SCHOLARSHIP = re.compile(
    r"\bvisa (guide|requirements?)\b|\btraining course\b|\bfund\b(?!ed|ing)",
    re.IGNORECASE,
)


def is_scholarship(row: ScholarshipRow) -> bool:
    return not NOT_SCHOLARSHIP.search(row.title)
