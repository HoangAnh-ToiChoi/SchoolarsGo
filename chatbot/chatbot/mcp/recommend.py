"""Công cụ recommendScholarships: học bổng còn mở, không có điều kiện nào thiếu, xếp theo mức hợp ngành."""

from datetime import date
from functools import partial
from typing import NamedTuple

from chatbot.mcp.cards import to_card
from chatbot.mcp.detail import check_profile
from chatbot.mcp.limits import SqlThreads
from chatbot.mcp.log import log_rank_failure
from chatbot.mcp.places import UNKNOWN_PLACE, Place, UnknownPlace, check_place
from chatbot.mcp.rank_client import RankClient, Ranking, RankUnavailable, to_rank_item, to_rank_profile
from chatbot.mcp.search import country_note, degrees_of, open_scholarships, reading_notes
from chatbot.mcp.store import RANK_COLUMNS, Store

NOTHING = "Không có học bổng còn mở nào qua được các điều kiện đã nêu. Thử bỏ nước hoặc bậc học mục tiêu."
BY_DEADLINE = (
    "Hiện chưa chấm được mức hợp ngành: danh sách xếp theo hạn nộp gần nhất, KHÔNG phải theo mức phù hợp với "
    "ngành. Nói rõ điều này với người dùng."
)
NO_FIELD_MATCH = (
    "Không tìm được học bổng nào khớp ngành này: mọi score đều bằng 0. Nói thẳng điều đó; danh sách chỉ là "
    "học bổng còn mở, đừng giới thiệu là hợp ngành. Có thể thử tên ngành rộng hơn bằng tiếng Anh."
)
NO_MATCH = "score = 0: tên và tóm tắt không có chữ nào về ngành này, cần xem trang nguồn."
SEE_COUNTRY = "Muốn xem riêng nước đó thì gọi searchScholarships với cùng nước và bậc học."
WHY_UNKNOWN = (
    "checks có unknown nghĩa là dữ liệu hoặc hồ sơ còn thiếu, đừng nói là đủ điều kiện. Công cụ chưa "
    "tự xét được quốc tịch và tuổi: xem webText của getScholarship và sourceUrl."
)


class Candidate(NamedTuple):
    card: dict
    checks: list[dict]
    # Nội dung gửi đi chấm
    item: dict

    def by_deadline(self) -> tuple:
        return (self.card["deadline"] is None, self.card["deadline"] or "", self.card["id"])


def find_candidates(store: Store, place: Place | None, profile: dict, today: date) -> list[Candidate]:
    scholarships = open_scholarships(store, today, RANK_COLUMNS)
    check_place(place, (item.record["country"] for item in scholarships))
    found = []
    for scholarship in scholarships:
        record = scholarship.record
        match = place.match(record["country"]) if place else None
        if place and not match:
            continue
        result = check_profile(profile, record, today)
        if result["overall"] == "ineligible":
            continue
        item = to_rank_item(record, degrees_of(record))
        card = to_card(scholarship, today, match, degree=profile["target_degree"])
        found.append(Candidate(card, result["checks"], item))
    return sorted(found, key=Candidate.by_deadline)


def _by_score(candidates: list[Candidate], ranking: Ranking) -> list[dict]:
    """Bản không chấm được (không có chữ) xuống cuối, giữ thứ tự theo hạn."""
    scored = [each for each in candidates if each.card["id"] in ranking.results]
    scored.sort(key=lambda each: (-ranking.results[each.card["id"]].score, each.card["id"]))
    items = []
    for each in scored:
        result = ranking.results[each.card["id"]]
        reasons = [reason.text for reason in result.reasons]
        items.append({**each.card, "score": result.score, "reasons": reasons, "checks": each.checks})
    return items + [_unscored(each) for each in candidates if each.card["id"] not in ranking.results]


def _unscored(candidate: Candidate) -> dict:
    return {**candidate.card, "score": None, "reasons": [], "checks": candidate.checks}


def _answer(items: list[dict], limit: int, model: str | None) -> dict:
    shown = items[:limit]
    # Xếp theo điểm nên bản đầu không có điểm nghĩa là không bản nào có
    no_match = bool(model) and not items[0]["score"]
    notes = [NO_FIELD_MATCH] if no_match else [] if model else [BY_DEADLINE]
    if len(items) > len(shown):
        notes.append(
            f"Hiện {len(shown)} trên {len(items)} học bổng còn mở và không có điều kiện nào chắc chắn thiếu. "
            f"{len(items)} KHÔNG phải số học bổng hợp ngành. Tăng limit (tối đa 10) để xem thêm."
        )
    # Thẻ chỉ có countryMatch khi người hỏi có chọn nước
    if any(item["countryMatch"] for item in items):
        exact = sum(item["countryMatch"] == "exact" for item in shown)
        notes.append(country_note([item["countryMatch"] for item in items]))
        notes.append(f"Đang hiện {exact} bản ghi đúng nước. {SEE_COUNTRY}")
    notes += [*reading_notes(shown), WHY_UNKNOWN]
    if not no_match and any(item["score"] == 0 for item in shown):
        notes.append(NO_MATCH)
    return {"items": shown, "rankedBy": "score" if model else "deadline", "model": model, "notes": notes}


def _empty(note: str) -> dict:
    return {"items": [], "rankedBy": "deadline", "model": None, "notes": [note]}


async def recommend_scholarships(
    threads: SqlThreads,
    store: Store,
    ranker: RankClient,
    field: str,
    place: Place | None,
    profile: dict,
    limit: int,
    today: date,
) -> dict:
    """`profile`: tên cột như bảng profiles, GPA đã về thang 4."""
    find = partial(find_candidates, store, place, profile, today)
    try:
        candidates = await threads.run(find)
    except UnknownPlace:
        return _empty(UNKNOWN_PLACE)
    if not candidates:
        return _empty(NOTHING)

    try:
        ranking = await ranker.rank(to_rank_profile(field, profile), [each.item for each in candidates])
    except RankUnavailable as error:
        log_rank_failure(str(error))
        return _answer([_unscored(each) for each in candidates], limit, None)
    return _answer(_by_score(candidates, ranking), limit, ranking.model)
