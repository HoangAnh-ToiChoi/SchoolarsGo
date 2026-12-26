"""Bản ghi trong bảng scholarships nhưng không phải học bổng (bài hướng dẫn visa, khóa học, quỹ cho tổ chức,
bài tổng hợp nhiều học bổng).

Ingestion cào cả các bài này; chatbot trả chúng như học bổng (A7: "Australia Student Visa Guide" ra làm
học bổng IELTS 6.0). Luật theo tiêu đề, giữ hẹp để không loại nhầm học bổng thật: "Fully Funded",
"Funding", "Fellowship" không bị loại.

Bài tổng hợp: tiêu đề MỞ ĐẦU bằng "(Fully Funded) Scholarships for …" (vd "Fully Funded Scholarships for
Kenyan 2027") là danh sách bài viết theo quốc tịch, không gắn trường / chương trình nào. Học bổng thật có tên
riêng đứng trước ("Ton Duc Thang University Scholarships 2027 (Fully Funded)", "… Fully Funded Master's
Scholarship") nên không khớp.
"""

import re

from chatbot.schemas.data import ScholarshipRow

NOT_SCHOLARSHIP = re.compile(
    r"\bvisa (guide|requirements?)\b|\btraining course\b|\bfund\b(?!ed|ing)"
    r"|^\s*(fully[- ]funded\s+)?scholarships\s+for\b",
    re.IGNORECASE,
)


def is_scholarship(row: ScholarshipRow) -> bool:
    # Nguồn mở rộng được chọn từng mục, chưa có trang trong app (không slug): "Kubota Fund" là học bổng
    return row.slug is None or not NOT_SCHOLARSHIP.search(row.title)
