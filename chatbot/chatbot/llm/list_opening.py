"""Câu mở đầu của câu trả lời dạng danh sách, do code viết từ số đếm của SQL.

Đo trên devV2FixB: model đọc đúng số mà vẫn hay vào thẳng danh sách, quên nói là không có học bổng nào khớp.
"""

from chatbot.schemas.chat import ListTotals, NumberedDoc

NOTHING_FOUND = {
    "country": (
        "Mình chưa thấy học bổng nào ghi rõ là học ở {place}. Mấy học bổng dưới đây chỉ ghi khu vực "
        "hoặc học ở nhiều nước, bạn xem trang chính thức để biết có nước đó không nhé."
    ),
    "deadline": (
        "Mình không thấy học bổng nào tới hạn trong khoảng thời gian bạn hỏi. Những hạn gần nhất là:"
    ),
    "": (
        "Mình chưa thấy học bổng nào ghi điều kiện đúng như bạn hỏi. Mấy học bổng dưới đây không ghi rõ điều "
        "kiện đó, bạn nên hỏi lại đơn vị cấp."
    ),
}


def _joined(parts: list[str]) -> str:
    return " và ".join(part for part in (", ".join(parts[:-1]), parts[-1]) if part)


def _states(totals: ListTotals) -> dict[str, int]:
    return {
        "còn hạn nộp": totals.open - totals.undated,
        "chưa rõ hạn nộp": totals.undated,
        "đã hết hạn kỳ này": totals.closed,
    }


def opening(docs: list[NumberedDoc]) -> str:
    """Câu đầu của câu trả lời dạng danh sách: số học bổng khớp do SQL đếm, model hay quên hoặc đếm sai."""
    totals = next((doc.totals for doc in docs if doc.totals), None)
    if not totals:
        return ""
    if not totals.found:
        return NOTHING_FOUND[totals.missed].format(place=totals.place or "nước bạn hỏi")
    if not totals.open:
        return (
            "Hiện không còn học bổng nào khớp với câu hỏi mà đang nhận hồ sơ, "
            f"{totals.closed} học bổng đã hết hạn kỳ này."
        )
    counts = {state: count for state, count in _states(totals).items() if count}
    found = f"Mình tìm thấy {totals.found} học bổng khớp với câu hỏi"
    if len(counts) == 1:
        return f"{found}, {'đều ' if totals.found > 1 else ''}{next(iter(counts))}."
    return f"{found}: {_joined([f'{count} {state}' for state, count in counts.items()])}."
