"""Thẻ học bổng phải nói khi mốc hạn đang hiện không chắc dành cho người hỏi. Chữ phạm vi chỉ ở webText."""

import json

import pytest

from chatbot.mcp.degrees import degrees_in
from chatbot.mcp.detail import get_scholarship
from chatbot.mcp.limits import SqlThreads
from chatbot.mcp.rank_client import RankClient
from chatbot.mcp.recommend import recommend_scholarships
from chatbot.mcp.search import Filters, search_scholarships
from tests.test_mcp_tools import TODAY, FakeStore, card, milestone, row

pytestmark = pytest.mark.anyio
READ = "webText.deadlines"
EMPTY = {"summary": None, "field_of_study": None}
# Như bản Emile Boutmy: bậc thạc sĩ đã qua, mốc còn mở là của bậc khác
MIXED = [milestone("2026-11-29", "thạc sĩ"), milestone("2027-01-13", "cử nhân, học phổ thông ngoài hệ Pháp")]
ROUNDS = [milestone("2026-12-08", "khóa tháng 12"), milestone("2027-01-06", "khóa tháng 1")]


def mixed(key: str = "a", deadlines=MIXED, **changes) -> dict:
    return row(key, **{**EMPTY, "degree": "Any", "title": f"Boutmy {key}", "deadlines": deadlines, **changes})


def profile(degree: str | None) -> dict:
    return {"gpa": 3.5, "certificates": [], "target_degree": degree}


async def every_tool(record: dict, degree: str | None) -> dict[str, dict]:
    """Thẻ của cùng một học bổng ở mọi nơi nó xuất hiện, và notes của công cụ 1, 3."""
    store, other = FakeStore(record), {**record, "id": "z", "title": "Boutmy z"}
    found = search_scholarships(store, Filters(degree=degree), 5, TODAY)
    detail = get_scholarship(store, record["id"], None, profile(degree), TODAY)
    choices = get_scholarship(FakeStore(record, other), None, "Boutmy", profile(degree), TODAY)
    ranked = await recommend_scholarships(
        SqlThreads(), store, RankClient("http://127.0.0.1:1", ""), "law", None, profile(degree), 5, TODAY
    )
    return {
        "search": found["items"][0],
        "detail": detail["scholarship"],
        "candidates": choices["candidates"][0],
        "recommend": ranked["items"][0],
        "notes": {"search": found["notes"], "recommend": ranked["notes"]},
    }


async def test_passed_round_is_told_in_every_tool():
    shown = await every_tool(mixed(deadlines=ROUNDS), "Master")
    notes = shown.pop("notes")
    for place, found in shown.items():
        text = found["deadlineText"]
        assert "có 1 mốc hạn khác đã qua" in text and READ in text, place
        assert (found["state"], found["deadline"]) == ("open", "2027-01-06"), place
        # Phạm vi là chữ từ web, không được chép ra ngoài webText
        assert "khóa tháng" not in text, place
    assert all(any(READ in note for note in each) for each in notes.values())


async def test_round_of_the_asked_degree_has_passed():
    shown = await every_tool(mixed(), "Master")
    notes = shown.pop("notes")
    for place, found in shown.items():
        text = found["deadlineText"]
        assert "Thạc sĩ" in text and "đã qua ngày 29/11/2026" in text and "13/01/2027" in text, place
        assert "còn nhận hồ sơ" not in text and "còn 18 ngày" not in text and "ngày cuối" not in text, place
        assert found["deadline"] is None and READ in text, place
        assert "Pháp" not in text, place
    assert all(any(READ in note for note in each) for each in notes.values())


@pytest.mark.parametrize("degree", ["Bachelor", "PhD", None])
async def test_other_degrees_get_only_the_general_warning(degree):
    shown = await every_tool(mixed(), degree)
    shown.pop("notes")
    for place, found in shown.items():
        assert found["deadline"] == "2027-01-13", place
        assert "có 1 mốc hạn khác đã qua" in found["deadlineText"], place


@pytest.mark.parametrize(
    "deadlines",
    [
        # Mốc sắp tới không nêu bậc, hoặc có nêu cả bậc được hỏi: không chắc là đã hết
        [milestone("2026-11-29", "thạc sĩ"), milestone("2027-01-13", "đợt 2")],
        [milestone("2026-11-29", "thạc sĩ"), milestone("2027-01-13", "cử nhân và thạc sĩ")],
        [milestone("2026-11-29", "thạc sĩ"), milestone("2027-01-13", "sau đại học")],
        [milestone("2026-11-29", "đợt 1"), milestone("2027-01-13", "cử nhân")],
        # Còn một đợt chưa công bố ngày, không ghi cho bậc nào
        [
            milestone("2026-11-29", "thạc sĩ"),
            milestone("2027-01-13", "cử nhân"),
            milestone(None, "", note="chưa công bố"),
        ],
    ],
)
def test_unclear_scope_never_says_the_degree_is_over(deadlines):
    shown = card(mixed(deadlines=deadlines), degree="Master")
    assert shown["deadline"] == "2027-01-13" and "còn nhận hồ sơ" in shown["deadlineText"]
    assert "có 1 mốc hạn khác đã qua" in shown["deadlineText"]


def test_different_scopes_are_told_even_when_nothing_has_passed():
    shown = card(mixed(deadlines=[milestone("2027-01-15", "LTU"), milestone("2027-02-15", "UPC, UdS")]))
    assert READ in shown["deadlineText"] and "LTU" not in shown["deadlineText"]
    unknown = card(mixed(deadline=None, deadlines=[milestone("2026-11-01", "Stirling"), milestone(None)]))
    assert unknown["state"] == "unknown" and "có 1 mốc hạn khác đã qua" in unknown["deadlineText"]


@pytest.mark.parametrize(
    "deadlines",
    [
        [milestone("2027-01-15", "xin học bổng")],
        [milestone("2027-01-15"), milestone("2027-02-15")],
        # Mốc của người châu Âu không phải là mốc của người hỏi
        [milestone("2027-01-15", "Non-EU/EEA"), milestone("2027-03-01", "EU/EEA/Switzerland")],
        [milestone("2026-11-01", "European applicants"), milestone("2027-01-15")],
    ],
)
def test_plain_deadlines_have_no_warning(deadlines):
    shown = search_scholarships(FakeStore(mixed(deadlines=deadlines)), Filters(), 5, TODAY)
    assert READ not in json.dumps(shown, ensure_ascii=False)


def test_closed_scholarship_keeps_its_plain_text():
    shown = card(mixed(deadlines=[milestone("2026-11-01", "đợt 1"), milestone("2026-12-01", "đợt 2")]))
    assert shown["state"] == "closed" and READ not in shown["deadlineText"]


def test_passed_degree_is_kept_but_listed_last():
    rows = [mixed(), row("b", degree="Master", deadlines=[milestone("2027-06-01")])]
    found = search_scholarships(FakeStore(*rows), Filters(degree="Master"), 5, TODAY)
    assert (found["total"], [item["id"] for item in found["items"]]) == (2, ["b", "a"])


@pytest.mark.parametrize(
    ("text", "degrees"),
    [
        ("thạc sĩ", {"Master"}),
        ("cử nhân, học phổ thông ngoài hệ Pháp", {"Bachelor"}),
        ("bậc đại học", {"Bachelor"}),
        ("sau đại học", {"Master", "PhD"}),
        ("bậc sau đại học", {"Master", "PhD"}),
        ("sau tiến sĩ", {"Postdoc"}),
        ("thạc sĩ và tiến sĩ", {"Master", "PhD"}),
        ("Master's programme admission", {"Master"}),
        ("International Undergraduate Excellence Award", {"Bachelor"}),
        ("Postgraduate Sanctuary Scholarship", {"Master", "PhD"}),
        ("Ph.D. applicants", {"PhD"}),
        # Tên trường, không phải bậc
        ("Đại học Stirling", set()),
        ("khóa có hạn tháng 12", set()),
        ("", set()),
        # Câu loại trừ thì không đọc được chắc chắn
        ("mọi bậc trừ tiến sĩ", set()),
        ("ứng viên không học thạc sĩ", set()),
        ("non-PhD applicants", set()),
    ],
)
def test_degrees_in_short_text(text, degrees):
    assert degrees_in(text) == degrees
