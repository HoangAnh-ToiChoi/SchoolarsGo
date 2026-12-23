"""Câu mở đầu của câu trả lời dạng danh sách, do code viết từ số đếm của SQL.

Đo trên devV2FixB: model đọc đúng số mà vẫn hay vào thẳng danh sách, quên nói là không có học bổng nào khớp.
"""

from chatbot.schemas.chat import ListTotals, NumberedDoc


def _joined(parts: list[str]) -> str:
    return " và ".join(part for part in (", ".join(parts[:-1]), parts[-1]) if part)


def _states(totals: ListTotals) -> dict[str, int]:
    return {
        "còn hạn nộp": totals.open - totals.undated,
        "chưa rõ hạn nộp": totals.undated,
        "đã hết hạn kỳ này": totals.closed,
    }


def opening(docs: list[NumberedDoc]) -> str:
    """Câu đầu của câu trả lời dạng danh sách: nêu lại điều kiện đã lọc và số học bổng khớp do SQL đếm."""
    totals = next((doc.totals for doc in docs if doc.totals), None)
    if not totals:
        return ""
    if not totals.found:
        return totals.missed
    asked = f" {totals.asked}" if totals.asked else ""
    if totals.soonest:
        return f"Trong {totals.open} học bổng{asked} còn hạn nộp, những học bổng có hạn gần nhất là:"
    if not totals.open:
        return f"Hiện không còn học bổng nào{asked} mà đang nhận hồ sơ, {totals.closed} học bổng đã hết hạn."
    counts = {state: count for state, count in _states(totals).items() if count}
    found = f"Mình tìm thấy {totals.found} học bổng{asked}"
    if not asked:
        found = f"Mình có {totals.found} học bổng trong dữ liệu"
    if len(counts) == 1:
        return f"{found}, {'đều ' if totals.found > 1 else ''}{next(iter(counts))}."
    return f"{found}: {_joined([f'{count} {state}' for state, count in counts.items()])}."
