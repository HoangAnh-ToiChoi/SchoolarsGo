"""Mốc hạn trên thẻ dành cho ai: thẻ chỉ hiện một ngày, mà học bổng có thể có hạn riêng cho từng nhóm.

Phạm vi của mốc là chữ chép từ web nên chỉ nằm ở `webText.deadlines`. Ở đây chỉ có câu do code viết.
"""

from datetime import date

from chatbot.data.deadline_scope import only_europeans
from chatbot.mcp.degrees import degrees_in
from chatbot.mcp.eligibility import DEGREE_LABELS
from chatbot.retrieval.deadlines import short
from chatbot.retrieval.name_match import phrase
from chatbot.schemas.chat import DeadlineEntry

# Cũng là dấu để biết thẻ nào có lời dặn này
READ_SCOPES = "gọi getScholarship và đọc webText.deadlines trước khi nói còn kịp"


def _ours(entries: list[DeadlineEntry]) -> list[DeadlineEntry]:
    """Mốc của học bổng, bỏ mốc chỉ dành cho người châu Âu khi còn mốc khác (như `scholarship_days`)."""
    entries = [entry for entry in entries if entry.kind == "scholarship"]
    return [entry for entry in entries if not only_europeans(entry.appliesTo)] or entries


def _has_passed(entry: DeadlineEntry, today: date) -> bool:
    return bool(entry.date) and date.fromisoformat(entry.date) < today


def passed_for(degree: str | None, entries: list[DeadlineEntry], today: date) -> date | None:
    """Ngày của mốc ghi cho bậc này, khi nó đã qua và mọi mốc còn lại đều ghi rõ là cho bậc khác.

    Chỉ cần một mốc còn lại không nêu bậc là chưa đủ chắc: khi đó thẻ chỉ có lời dặn chung.
    """
    if not degree:
        return None
    ours = _ours(entries)
    own = [entry for entry in ours if _has_passed(entry, today) and degree in degrees_in(entry.appliesTo)]
    left = [degrees_in(entry.appliesTo) for entry in ours if not _has_passed(entry, today)]
    if not own or not left or any(not named or degree in named for named in left):
        return None
    return max(date.fromisoformat(entry.date) for entry in own)


def passed_text(degree: str, passed: date, coming: list[date]) -> str:
    nearest = f" (gần nhất {coming[0]:%d/%m/%Y})" if coming else ""
    return (
        f"LƯU Ý: mốc hạn ghi cho bậc {DEGREE_LABELS[degree]} đã qua ngày {passed:%d/%m/%Y}; mốc còn "
        f"mở{nearest} ghi cho bậc khác, không phải hạn của bậc này: {READ_SCOPES}"
    )


def scope_warning(entries: list[DeadlineEntry], today: date) -> list[str]:
    ours = _ours(entries)
    passed = {entry.date for entry in ours if _has_passed(entry, today)}
    if passed:
        return [
            f"LƯU Ý: có {len(passed)} mốc hạn khác đã qua, tùy đợt, bậc học hoặc nhóm ứng viên: {READ_SCOPES}"
        ]
    if len({phrase(short(entry.appliesTo)) for entry in ours}) > 1:
        return [f"LƯU Ý: các mốc hạn áp dụng cho đợt hoặc nhóm khác nhau: {READ_SCOPES}"]
    return []
