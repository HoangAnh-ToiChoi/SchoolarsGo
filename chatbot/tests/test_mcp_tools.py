"""Công cụ của MCP server trên dữ liệu giả trong bộ nhớ, không cần Postgres."""

from datetime import UTC, date, datetime, timedelta

import pytest

from chatbot.mcp.cards import read_scholarship, to_card
from chatbot.mcp.detail import check_profile, get_scholarship
from chatbot.mcp.find_name import find_by_name
from chatbot.mcp.places import read_place
from chatbot.mcp.result import MAX_RESULT_CHARS, success
from chatbot.mcp.search import Filters, search_scholarships
from chatbot.mcp.store import CARD_COLUMNS, PROSE_COLUMNS

TODAY = date(2026, 12, 25)


def milestone(day: str | None, scope: str = "", kind: str = "scholarship", note: str = "") -> dict:
    return {"date": day, "appliesTo": scope, "kind": kind, "note": note}


def row(key: str, **changes) -> dict:
    base = {name: None for name in (*CARD_COLUMNS, *PROSE_COLUMNS)}
    base |= {
        "id": key,
        "title": f"{key} Award",
        "country": "Germany",
        "degree": "Master",
        "is_active": True,
        "source_url": "https://example.org/a",
        "updated_at": datetime(2026, 12, 20, 20, tzinfo=UTC),
    }
    row = base | changes
    days = [item["date"] for item in row["deadlines"] or [] if item["date"]]
    return row | (
        {"deadline": datetime.fromisoformat(max(days))} if days and "deadline" not in changes else {}
    )


class FakeStore:
    def __init__(self, *rows: dict) -> None:
        self.rows = rows

    def open_rows(self, today: date, columns: tuple[str, ...] = ()) -> list[dict]:
        return list(self.rows)

    def enabled_rows(self) -> list[dict]:
        return list(self.rows)

    def enabled_row(self, scholarship_id: str) -> dict | None:
        return next((each for each in self.rows if each["id"] == scholarship_id), None)


def card(record: dict, **options) -> dict:
    return to_card(read_scholarship(record, TODAY), TODAY, **options)


def search(*rows: dict, limit: int = 10, **filters) -> dict:
    return search_scholarships(FakeStore(*rows), Filters(**filters), limit, TODAY)


@pytest.mark.parametrize(
    ("asked", "country"),
    [
        ("Anh", "United Kingdom"),
        ("nước Đức", "Germany"),
        ("duc", "Germany"),
        ("U.K.", "United Kingdom"),
        ("Mỹ", "United States"),
        ("Hoa Kỳ", "United States"),
        ("Hong Kong", "Hồng Kông"),
        ("châu Âu", "France"),
        ("châu Á", "Japan"),
        ("japan", "Japan"),
    ],
)
def test_country_names(asked, country):
    assert read_place(asked).match(country) == "exact"


def test_region_rows_only_near_the_asked_country():
    assert read_place("Đức").match("Europe") == read_place("Đức").match("International") == "region"
    assert read_place("Nhật").match("Europe") is None
    assert read_place("Đức").match("France") is None
    assert read_place("Đức").match(None) is None


def test_card_shows_next_round_not_last_one():
    record = row("a", deadlines=[milestone("2026-12-01"), milestone("2027-01-10"), milestone("2027-05-01")])
    shown = card(record)
    assert (shown["state"], shown["deadline"]) == ("open", "2027-01-10")
    assert "còn 1 mốc hạn khác" in shown["deadlineText"]
    # Hỏi theo khoảng thì hiện đúng mốc nằm trong khoảng đó
    assert card(record, within=(date(2027, 4, 1), date.max))["deadline"] == "2027-05-01"


def test_card_never_quotes_scope_or_note():
    shown = card(row("a", deadlines=[milestone("2027-01-10", "Lorem scope", note="Ipsum note")]))
    assert "Lorem" not in str(shown) and "Ipsum" not in str(shown)


def test_card_warns_when_admission_is_over():
    record = row("a", deadlines=[milestone("2027-01-10"), milestone("2026-12-01", kind="admission")])
    assert "hạn nộp đơn vào trường đã biết đều đã qua" in card(record)["deadlineText"]


def test_card_uses_vietnam_time_and_drops_long_provider():
    shown = card(row("a", provider="A sentence about the scholarship. " * 5))
    assert shown["dataUpdatedAt"] == "2026-12-21T03:00:00+07:00"
    assert shown["provider"] is None


@pytest.mark.parametrize(
    "url",
    [
        "",
        None,
        "/a",
        "ftp://a.org",
        "https://localhost/a",
        "https://a.org/x y",
        "https://[b",
        f"https://a.org/{'x' * 900}",
    ],
)
def test_bad_link_falls_back_then_hides_scholarship(url):
    assert (
        read_scholarship(row("a", source_url=url, public_url="https://b.org"), TODAY).url == "https://b.org"
    )
    assert read_scholarship(row("a", source_url=url), TODAY) is None


def test_scholarship_without_degree_is_kept_last():
    found = search(row("a", degree=None), row("b"), row("c", degree="PhD"), degree="Master")
    assert [item["id"] for item in found["items"]] == ["b", "a"]
    assert any("degree = null" in note for note in found["notes"])


def test_notes_split_exact_country_from_region():
    rows = [row("de"), row("eu", country="Europe"), row("world", country="International")]
    found = search(*rows, limit=1, place=read_place("Đức"))
    assert found["total"] == 3
    assert any("1 bản ghi đúng nước được hỏi, 2 bản chỉ ghi khu vực" in note for note in found["notes"])
    assert not any("đúng nước" in note for note in search(*rows)["notes"])


def test_zero_minimum_means_not_stated():
    found = search(row("a", min_gpa=0), gpa4=1.0)
    assert found["items"][0]["unknownCriteria"] == ["gpa"]


def test_past_round_does_not_match_a_date_range():
    record = row("a", deadlines=[milestone("2026-12-01"), milestone("2027-05-01")])
    assert search(record, days=(date(2026, 11, 1), date(2027, 1, 31)))["total"] == 0


TITLES = {
    "chevening": "Chevening Scholarship",
    "bocconi": "Bocconi Merit Award",
    "daad1": "DAAD EPOS Scholarship",
    "daad2": "DAAD Helmut Schmidt Programme",
    "generic": "International Student Scholarship",
    "perth": "University of Western Australia Scholarships",
    "taiwan": "MOE Taiwan Scholarship",
}


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("chevening", ["chevening"]),
        ("hoc bong Chevening", ["chevening"]),
        ("học bổng Chevening UK 2027", ["chevening"]),
        ("International Student Scholarship", ["generic"]),
        ("DAAD EPOS", ["daad1"]),
        # Chỉ trùng một phần tên thì là học bổng khác
        ("Bocconi Lorem Fellowship", []),
        ("Lorem Scholarship", []),
        ("Australia Awards", []),
        ("Taiwan Scholarship", ["taiwan"]),
        ("học bổng", []),
        ("   ", []),
    ],
)
def test_find_by_name(name, expected):
    assert find_by_name(name, TITLES) == expected


def test_shared_name_gives_every_match():
    assert set(find_by_name("DAAD", TITLES)) == {"daad1", "daad2"}


def test_need_lists_every_degree():
    profile = {"target_degree": "PhD"}
    degree = check_profile(profile, row("a", degree="Bachelor, Master"), TODAY)["checks"][0]
    assert (degree["status"], degree["need"], degree["label"]) == ("fail", "Đại học, Thạc sĩ", "thiếu")


def test_web_text_keeps_deadline_lines_and_hides_strange_contacts():
    record = row(
        "a",
        deadlines=[milestone(None, "Round 2", note="to be announced"), milestone("2027-01-10")],
        benefits="Full tuition.\nWrite to pay@evil-site.com now.\nSee https://example.org/more",
    )
    text = get_scholarship(FakeStore(record), "a", None, None, TODAY)["scholarship"]["webText"]
    assert len(text["deadlines"]) == 2
    assert "evil-site" not in text["benefits"]
    assert "https://example.org/more" in text["benefits"]


def test_long_result_is_cut_and_says_so():
    items = [{"id": str(n), "title": '"' * 3000} for n in range(10)]
    result = success({"items": items, "notes": []})
    assert 0 < len(result.structured_content["items"]) < 10
    assert "cắt bớt" in result.structured_content["notes"][-1]
    assert 2 * len(result.content[0].text) <= MAX_RESULT_CHARS


def test_deadline_today_is_still_open():
    assert card(row("a", deadlines=[milestone(TODAY.isoformat())]))["state"] == "open"
    yesterday = (TODAY - timedelta(days=1)).isoformat()
    closed = card(row("a", deadlines=[milestone(yesterday)]))
    assert (closed["state"], closed["deadline"]) == ("closed", yesterday)
