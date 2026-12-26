"""Công cụ searchScholarships: lọc học bổng còn mở theo nước, bậc, điểm và khoảng hạn nộp."""

from datetime import date
from typing import NamedTuple

from chatbot.mcp.cards import (
    OPEN_STATES,
    Days,
    Scholarship,
    coming_days,
    passed_round,
    read_scholarship,
    to_card,
)
from chatbot.mcp.eligibility import ANY_DEGREE, positive_or_none
from chatbot.mcp.milestones import READ_SCOPES
from chatbot.mcp.places import UNKNOWN_PLACE, CountryMatch, Place, UnknownPlace, check_place
from chatbot.mcp.store import Store
from chatbot.schemas.data import DEGREE_SEPARATOR


class Filters(NamedTuple):
    """`gpa4`, `ielts` là điểm của người hỏi. `days`: hai đầu khoảng hạn nộp, đều tính."""

    place: Place | None = None
    degree: str | None = None
    gpa4: float | None = None
    ielts: float | None = None
    days: Days | None = None


class Found(NamedTuple):
    item: Scholarship
    match: CountryMatch | None
    # Điểm được hỏi mà học bổng không ghi mức tối thiểu
    unknown: list[str]
    no_degree: bool
    day: date | None

    def rank(self) -> tuple:
        vague = len(self.unknown) + self.no_degree
        return (self.match == "region", vague, self.day or date.max, self.item.record["id"])


def degrees_of(record: dict) -> list[str]:
    return (record["degree"] or "").split(DEGREE_SEPARATOR) if record["degree"] else []


def open_scholarships(store: Store, today: date, columns: tuple[str, ...] = ()) -> list[Scholarship]:
    found = (read_scholarship(record, today) for record in store.open_rows(today, columns))
    return [item for item in found if item and item.facts.state in OPEN_STATES]


def _check(item: Scholarship, filters: Filters, today: date) -> Found | None:
    """None khi có một điều kiện chắc chắn không khớp."""
    match = filters.place.match(item.record["country"]) if filters.place else None
    if filters.place and not match:
        return None

    degrees = degrees_of(item.record)
    if filters.degree and degrees and not {filters.degree, ANY_DEGREE} & set(degrees):
        return None

    unknown = []
    for name, have in (("gpa", filters.gpa4), ("ielts", filters.ielts)):
        need = positive_or_none(item.record[f"min_{name}"])
        if have is not None and need is None:
            unknown.append(name)
        elif have is not None and need > have:
            return None

    day = next(iter(coming_days(item, today, filters.days)), None)
    if filters.days and not day:
        return None
    if passed_round(item, today, filters.degree):
        # Vẫn giữ trong danh sách, nhưng không để hạn của bậc khác đưa nó lên đầu
        day = None
    return Found(item, match, unknown, bool(filters.degree and not degrees), day)


def reading_notes(cards: list[dict]) -> list[str]:
    """Cách đọc các giá trị dễ hiểu nhầm có trong những thẻ đang hiện."""
    notes = []
    if any(card["countryMatch"] == "region" for card in cards):
        notes.append(
            "countryMatch = region: nguồn chỉ ghi khu vực hoặc quốc tế, xem trang nguồn để biết học ở đâu."
        )
    if any(card["state"] == "unknown" for card in cards):
        notes.append("state = unknown: chưa rõ hạn nộp, đừng nói là chắc chắn còn kịp.")
    if any(READ_SCOPES in card["deadlineText"] for card in cards):
        notes.append(f"Có thẻ mang LƯU Ý trong deadlineText vì hạn tùy đợt, bậc hoặc nhóm: {READ_SCOPES}.")
    return notes


def country_note(matches: list[CountryMatch | None]) -> str:
    """Không nêu riêng thì tổng số dễ bị đọc thành số học bổng ở đúng nước được hỏi."""
    exact = matches.count("exact")
    return (
        f"Trong {len(matches)} học bổng này, {exact} bản ghi đúng nước được hỏi, "
        f"{len(matches) - exact} bản chỉ ghi khu vực hoặc quốc tế. Khi nói số học bổng ở nước này, chỉ dùng "
        "số bản ghi đúng nước."
    )


def _notes(found: list[Found], shown: list[Found], filters: Filters) -> list[str]:
    if not found:
        return ["Không có học bổng còn mở nào khớp mọi điều kiện. Thử bỏ bớt một điều kiện."]
    notes = []
    if len(found) > len(shown):
        notes.append(f"Hiện {len(shown)} trên {len(found)} học bổng. Tăng limit (tối đa 10) hoặc lọc thêm.")
    if filters.place:
        notes.append(country_note([each.match for each in found]))
    if any(each.unknown for each in shown):
        notes.append(
            "unknownCriteria: học bổng không ghi mức điểm tối thiểu đó, chưa kết luận được là đủ điểm."
        )
    if any(each.no_degree for each in shown):
        notes.append("Học bổng có degree = null không ghi bậc học, cần xem trang nguồn.")
    return notes


def search_scholarships(store: Store, filters: Filters, limit: int, today: date) -> dict:
    scholarships = open_scholarships(store, today)
    try:
        check_place(filters.place, (item.record["country"] for item in scholarships))
    except UnknownPlace:
        return {"total": None, "items": [], "notes": [UNKNOWN_PLACE]}
    checked = (_check(item, filters, today) for item in scholarships)
    found = sorted((each for each in checked if each), key=Found.rank)
    shown = found[:limit]
    items = [
        {
            **to_card(each.item, today, each.match, filters.days, filters.degree),
            "unknownCriteria": each.unknown,
        }
        for each in shown
    ]
    return {
        "total": len(found),
        "items": items,
        "notes": _notes(found, shown, filters) + reading_notes(items),
    }
