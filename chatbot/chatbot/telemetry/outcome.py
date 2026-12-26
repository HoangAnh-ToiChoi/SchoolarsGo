"""Phân loại kết quả một lượt chat để tìm câu hỏi trượt. Chỉ là luật nhanh, không thay giám khảo của eval."""

import re
from typing import Literal

from chatbot.telemetry.metrics import TurnMetrics

Outcome = Literal["answered", "noAnswer", "noDocs", "outOfScope", "limited", "error", "aborted"]
# Lượt đáng xem lại: thiếu dữ liệu, tìm trượt hoặc hỏng. "aborted" là người dùng tự ngắt nên không tính
FAILED: tuple[Outcome, ...] = ("noAnswer", "noDocs", "outOfScope", "limited", "error")
# Câu trả lời mở đầu bằng "chưa có thông tin…". Chỉ xét đoạn đầu: phía sau hay có "chưa có thông tin về X"
# cho một ý phụ, dù câu chính đã được trả lời
NO_ANSWER = re.compile(
    r"(?:chưa|không) (?:có|thấy) (?:\w+ ){0,3}?(?:thông tin|dữ liệu|học bổng)|(?:chưa|không) tìm thấy",
    re.IGNORECASE,
)


def classify(metrics: TurnMetrics) -> Outcome:
    if metrics.error_code:
        return "limited" if metrics.error_code == "LlmLimited" else "error"
    if metrics.intent is None:
        return "aborted"
    if metrics.intent == "outOfScope":
        return "outOfScope"
    if metrics.intent == "greeting":
        return "answered"
    if not metrics.sources:
        return "noDocs"
    return "noAnswer" if NO_ANSWER.search(metrics.answer_head) else "answered"
