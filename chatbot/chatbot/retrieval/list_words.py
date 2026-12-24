"""Lời tiếng Việt cho câu tìm danh sách: đã lọc theo điều kiện gì, vì sao không có học bổng nào khớp."""

from datetime import date

from chatbot.retrieval.amount_words import Amount, amount_text
from chatbot.retrieval.regions import place_name
from chatbot.schemas.chat import Filters

DEGREES = {"Bachelor": "cử nhân", "Master": "thạc sĩ", "PhD": "tiến sĩ"}
NEARBY = (
    "Mấy học bổng dưới đây chỉ ghi khu vực hoặc học ở nhiều nước, bạn xem trang chính thức để biết có nước "
    "đó không nhé."
)
NO_PLACE = f"Mình chưa thấy học bổng nào ghi rõ là học ở {{place}}. {NEARBY}"
NONE_IN_PLACE = f"Trong {{count}} học bổng ở {{place}}, mình chưa thấy cái nào {{lacking}}. {NEARBY}"
OTHERS_IN_PLACE = (
    "Trong {count} học bổng ở {place}, mình chưa thấy cái nào {lacking}. Các học bổng khác ở {place} là:"
)
NO_DEADLINE = "Mình không thấy học bổng nào {asked}. Những hạn gần nhất sau đó là:"
NOT_STATED = (
    "Mình chưa thấy học bổng nào ghi điều kiện đúng như bạn hỏi. Mấy học bổng dưới đây không ghi rõ điều "
    "kiện đó, bạn nên hỏi lại đơn vị cấp."
)


def period(filters: Filters, today: date) -> str:
    after, before = filters.deadlineAfter, filters.deadlineBefore
    if before and before < today:
        start = f"từ {after:%d/%m/%Y} " if after else ""
        return f"có hạn nộp {start}tới {before:%d/%m/%Y}"
    if before:
        return f"có hạn nộp từ {max(after or today, today):%d/%m/%Y} tới {before:%d/%m/%Y}"
    # LLM hay điền "từ hôm nay" cho câu hỏi còn nộp được: không phải một khoảng được hỏi
    return f"có hạn nộp từ {after:%d/%m/%Y} trở đi" if after and after > today else ""


def _limits(filters: Filters, today: date, amount: Amount | None = None) -> list[str]:
    scores = (("IELTS", filters.maxIelts, ""), ("GPA", filters.maxGpa, "/4.0"))
    limits = [f"yêu cầu {name} không quá {score}{scale}" for name, score, scale in scores if score]
    limits += [amount_text(amount)] if amount else []
    return [part for part in (*limits, period(filters, today)) if part]


def asked_text(filters: Filters, full: bool, today: date, amount: Amount | None = None) -> str:
    """Đứng sau chữ "học bổng": "toàn phần bậc thạc sĩ ở Đức, có hạn nộp từ ... tới ..."."""
    kind = [
        "toàn phần" if full else "",
        f"bậc {DEGREES[filters.degree]}" if filters.degree in DEGREES else "",
        f"ở {place_name(filters.country)}" if filters.country else "",
    ]
    limits = _limits(filters, today, amount)
    return ", ".join(part for part in (" ".join(filter(None, kind)), *limits) if part)


def needs_text(filters: Filters, full: bool, amount: Amount | None = None) -> str:
    """Điều được hỏi mà nhiều trang không ghi."""
    scores = [name for name, score in (("IELTS", filters.maxIelts), ("GPA", filters.maxGpa)) if score]
    needs = [f"yêu cầu {' hay '.join(scores)}"] if scores else []
    return " và ".join([*needs, *(["mức tài trợ"] if full else []), *(["số tiền"] if amount else [])])


def lacking_text(filters: Filters, full: bool, today: date, amount: Amount | None = None) -> str:
    """Đứng sau "chưa thấy cái nào": các điều kiện ngoài nước học."""
    kind = [
        "ghi là toàn phần" if full else "",
        f"ghi bậc {DEGREES[filters.degree]}" if filters.degree in DEGREES else "",
    ]
    limits = _limits(filters, today, amount)
    return ", ".join(part for part in (*kind, *limits) if part) or "đang nhận hồ sơ"
