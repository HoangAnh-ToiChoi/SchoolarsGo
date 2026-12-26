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
    assert find_by_name(name, TITLES).ids == expected


def test_shared_name_gives_every_match():
    assert set(find_by_name("DAAD", TITLES).ids) == {"daad1", "daad2"}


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


HSP = "DAAD Helmut-Schmidt-Programme"
FAMILIES = {
    "passau": f"{HSP} (Đại học Passau)",
    "erfurt": f"{HSP} – MPP, Willy Brandt School, Đại học Erfurt",
    "hbrs": f"{HSP} – Thạc sĩ Social Protection, H-BRS",
    "kaist": "KAIST Scholarship (sau đại học)",
    "kps": "KAIST KPS (tiến sĩ và thạc sĩ–tiến sĩ tích hợp)",
    "si": "Swedish Institute Scholarships 2027-2028",
    "women": "Swedish Institute Pioneering Women in STEM Scholarship 2027-2028",
    "chevening": "Chevening (Chính phủ Anh)",
    "italy": "Học bổng Chính phủ Ý (MAECI)",
    "india": "Học bổng ICCR (Chính phủ Ấn Độ)",
    "treaty": "Học bổng Hiệp định đi Trung Quốc 2027 (Bộ GD&ĐT)",
    "rmit": "RMIT Top-up Scholarship – Đề án 89 (tiến sĩ)",
    "full": "KAIST – hỗ trợ toàn phần cho sinh viên quốc tế bậc đại học",
    "uts": "UTS – Đề án 89 (tiến sĩ)",
    "sghMaster": "Học bổng SGH Foundation cho du học sinh Đông Nam Á, bậc thạc sĩ",
    "sghBachelor": "Học bổng SGH Foundation cho du học sinh Đông Nam Á, bậc đại học",
    "globe": "Erasmus Mundus GLOBE: Global Change Ecology",
    "globed": "Erasmus Mundus GLOBED: Education Policies",
}


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        # Phần trong ngoặc và năm là chỗ phân biệt các bản cùng tên
        (HSP, {"passau", "erfurt", "hbrs"}),
        (f"{HSP} Passau", {"passau"}),
        (f"{HSP} Leipzig", set()),
        ("KAIST Scholarship", {"kaist", "kps", "full"}),
        ("Swedish Institute Scholarships", {"si", "women"}),
        ("UK Government Chevening Scholarship", {"chevening"}),
        ("Erasmus Mundus GLOBE", {"globe"}),
        ("SGH Foundation", {"sghMaster", "sghBachelor"}),
        ("SGH Foundation bậc thạc sĩ", {"sghMaster", "sghBachelor"}),
        # Tên tiếng Việt
        ("Đề án 89", {"rmit", "uts"}),
        ("de an 89", {"rmit", "uts"}),
        ("Đề án 89 scholarship", {"rmit", "uts"}),
        ("Chính phủ Ý", {"italy"}),
        ("học bổng chính phủ Ấn Độ", {"india"}),
        ("Chính phủ Anh", {"chevening"}),
        ("Học bổng Hiệp định", {"treaty"}),
        ("Hiệp định Trung Quốc", {"treaty"}),
        # Có chữ không nằm trong tiêu đề nào thì là học bổng khác
        ("Chính phủ Nhật", set()),
        ("Chính phủ Trung Quốc", set()),
        ("Đề án 322", set()),
        # Chỉ có tên nước thì không phải là tên học bổng
        ("Trung Quốc", set()),
        # Chữ chỉ bậc học, đối tượng, mức hỗ trợ cũng không phải là tên
        ("học bổng toàn phần", set()),
        ("tiến sĩ", set()),
        ("học bổng sau đại học", set()),
    ],
)
def test_names_shared_by_a_family(name, expected):
    assert set(find_by_name(name, FAMILIES).ids) == expected


def test_full_title_gives_exactly_one():
    for key, title in FAMILIES.items():
        assert find_by_name(title, FAMILIES) == ([key], True)


def test_cut_candidates_say_how_many_and_put_open_first():
    closed = [row(f"c{n}", title=f"DAAD Lorem {n}", deadlines=[milestone("2026-01-01")]) for n in range(6)]
    still_open = [
        row(f"o{n}", title=f"DAAD Ipsum {n}", deadlines=[milestone("2027-03-01")]) for n in range(2)
    ]
    found = get_scholarship(FakeStore(*closed, *still_open), None, "DAAD", None, TODAY)
    assert [item["state"] for item in found["candidates"]] == ["open"] * 2 + ["closed"] * 3
    notes = " ".join(found["notes"])
    assert "8 học bổng" in notes and "searchScholarships" in notes
    few = get_scholarship(FakeStore(*still_open), None, "DAAD", None, TODAY)
    assert "searchScholarships" not in " ".join(few["notes"])


@pytest.mark.parametrize(
    ("asked", "country"),
    [
        ("Anh Quốc", "United Kingdom"),
        ("Vương quốc Liên hiệp Anh và Bắc Ireland", "United Kingdom"),
        ("CHLB Đức", "Germany"),
        ("Cộng hòa Liên bang Đức", "Germany"),
        ("Sing", "Singapore"),
        ("Xin-ga-po", "Singapore"),
        ("Hung-ga-ri", "Hungary"),
        ("Ai Len", "Ireland"),
        ("Thụy Sỹ", "Switzerland"),
        ("Hợp chủng quốc Hoa Kỳ", "United States"),
        ("Ca-na-đa", "Canada"),
        ("Nga", "Russia"),
        ("Republic of Korea", "South Korea"),
        ("The Netherlands", "Netherlands"),
    ],
)
def test_more_vietnamese_country_names(asked, country):
    assert read_place(asked).match(country) == "exact"


@pytest.mark.parametrize("asked", ["Atlantis", "Germany, France", "Đức và Pháp", "zxqv"])
def test_unknown_country_is_not_zero_scholarships(asked):
    found = search(row("a"), row("b", country="International"), place=read_place(asked))
    # total = 0 dễ bị đọc thành "không có học bổng ở nước này"
    assert (found["total"], found["items"]) == (None, [])
    assert "Không nhận ra tên nước" in found["notes"][0] and "tiếng Anh" in found["notes"][0]


@pytest.mark.parametrize("asked", ["Kenya", "Ai Cập", "Brazil", "Iceland"])
def test_real_country_without_data_still_answers(asked):
    found = search(row("a"), row("b", country="International"), place=read_place(asked))
    assert found["total"] == 1 and "0 bản ghi đúng nước" in " ".join(found["notes"])


def test_country_only_in_the_data_is_known():
    assert search(row("a", country="Wakanda"), place=read_place("wakanda"))["total"] == 1


def test_age_note_points_to_web_text():
    profile = {"gpa": 3.0, "certificates": [], "target_degree": "Master"}
    notes = " ".join(get_scholarship(FakeStore(row("a")), "a", None, profile, TODAY)["notes"])
    assert "Dữ liệu chưa có" not in notes
    assert "webText" in notes and "quốc tịch" in notes and "tuổi" in notes


TOPICS = {
    "yonsei": "Yonsei International Companion Scholarship",
    "york": "York International Masters Scholarship",
    "sakata": "Học bổng Sakata cho du học sinh ngành nông nghiệp",
    "law": "Amsterdam Merit Scholarship – Khoa Luật, Đại học Amsterdam",
    "seiho": "Học bổng Seiho của Hiệp hội Bảo hiểm Nhân thọ Nhật Bản (JEES)",
    "culture": "Khóa tiếng Nhật cho chuyên gia văn hóa và học thuật (Japan Foundation Kansai)",
    "dentist": "Học bổng nghiên cứu nha khoa của Hiệp hội Nha khoa Nhật Bản",
    "jlpt": "Học bổng JEES hỗ trợ học tiếng Nhật (theo điểm JLPT)",
    "gothenburg": "The University of Gothenburg Axel Adler Scholarships",
    "mpp": "DAAD Helmut-Schmidt-Programme – MPP, Willy Brandt School",
    "hk": "Hong Kong PhD Fellowship Scheme",
    "danish": "Danish Government Scholarships for Non-EU Students",
    "forest": "DAAD EPOS – MSc Tropical Forestry, TU Dresden",
}


NOT_NAMES = (
    "học bổng y khoa, y tế, ngành y, y dược, Y, yo, học bổng nông nghiệp, hoc bong nong nghiep, "
    "học bổng luật, bảo hiểm, văn hóa, chuyên gia, chuyen gia, nha khoa, khóa tiếng Nhật, MPP, Hong Kong"
).split(", ")


@pytest.mark.parametrize("name", NOT_NAMES)
def test_topic_is_not_a_name(name):
    assert find_by_name(name, TOPICS).ids == []


def test_one_match_without_a_proper_name_is_only_a_candidate():
    assert find_by_name("Tropical Forestry", TOPICS) == (["forest"], False)
    assert find_by_name("Sakata", TOPICS) == (["sakata"], True)
    assert find_by_name("Gothenburg", TOPICS) == (["gothenburg"], True)
    assert find_by_name("Danish Government Scholarship", TOPICS) == (["danish"], True)
    assert find_by_name("Hong Kong PhD Fellowship", TOPICS) == (["hk"], True)
    core = "Khóa tiếng Nhật cho chuyên gia văn hóa và học thuật"
    assert find_by_name(core, TOPICS) == (["culture"], True)
    store = FakeStore(row("a", title=TOPICS["forest"]))
    found = get_scholarship(store, None, "tropical forestry", None, TODAY)
    assert [item["id"] for item in found["candidates"]] == ["a"] and "scholarship" not in found
    assert "recommendScholarships" in " ".join(found["notes"])
    missing = get_scholarship(store, None, "học bổng nông nghiệp", None, TODAY)
    assert "Không tìm thấy" in missing["notes"][0] and "recommendScholarships" in missing["notes"][0]


@pytest.mark.parametrize(
    ("name", "country", "found"),
    [
        ("Chevening Nhật Bản", "United Kingdom", False),
        ("Chevening Japan", "United Kingdom", False),
        ("Chevening Duc", "United Kingdom", False),
        ("Chevening UK", "United Kingdom", True),
        ("Chevening Anh", "United Kingdom", True),
        ("Chevening châu Âu", "United Kingdom", True),
        ("Chevening (Chính phủ Anh)", "Japan", True),
        # Chưa biết học ở đâu thì không kết luận là sai nước
        ("Chevening Nhật Bản", None, True),
        ("Chevening Nhật Bản", "Europe", True),
        ("Chevening Nhật Bản", "International", True),
        # Người hỏi là người Việt, "Việt Nam" không phải là nơi học
        ("Chevening Việt Nam", "United Kingdom", True),
    ],
)
def test_name_with_another_country_is_another_scholarship(name, country, found):
    titles, countries = {"a": "Chevening (Chính phủ Anh)"}, {"a": country}
    assert find_by_name(name, titles, countries).ids == (["a"] if found else [])


def test_match_by_initials_asks_to_confirm_the_title():
    store = FakeStore(row("a", title="ARES International Training Scholarships"))
    found = get_scholarship(store, None, "AIT", None, TODAY)
    assert "scholarship" not in found and [item["id"] for item in found["candidates"]] == ["a"]
    notes = " ".join(found["notes"])
    assert "chữ cái đầu" in notes and "id" in notes and "tên ngành" not in notes


LEEDS = {"title": "Leeds Masters International Excellence Scholarships 2027", "degree": "Master"}


@pytest.mark.parametrize(
    ("name", "record", "expected"),
    [
        ("leeds PhD", LEEDS, ("Tiến sĩ", "Thạc sĩ")),
        ("leeds tien si", LEEDS, ("Tiến sĩ", "Thạc sĩ")),
        (
            "học bổng NTU undergraduate",
            {"title": "NTU Nanyang Business School PhD Scholarship 2027", "degree": "PhD"},
            ("Đại học", "Tiến sĩ"),
        ),
        ("gks undergraduate", {"title": "Global Korea (GKS)", "degree": None}, ("Đại học", "chưa rõ")),
        # Tên đủ chữ mà vẫn nêu bậc khác
        ("KAIST KPS bachelor", {"title": "KAIST KPS", "degree": "Master, PhD"}, ("Đại học", "Thạc sĩ")),
    ],
)
def test_other_degree_in_the_name_is_told(name, record, expected):
    found = get_scholarship(FakeStore(row("a", **record)), None, name, None, TODAY)
    assert "scholarship" not in found and [item["id"] for item in found["candidates"]] == ["a"]
    notes = " ".join(found["notes"])
    assert all(word in notes for word in expected), notes


@pytest.mark.parametrize(
    ("name", "record"),
    [
        ("leeds master", LEEDS),
        ("thạc sĩ leeds", LEEDS),
        ("leeds sau đại học", LEEDS),
        ("leeds", LEEDS),
        ("leeds PhD", {**LEEDS, "degree": "Any"}),
        ("đại học leeds", LEEDS),
        # Cột bậc trống hoặc thiếu nhưng chính tiêu đề ghi bậc đó
        ("exeter undergraduate", {"title": "Exeter Undergraduate Scholarship", "degree": None}),
        ("wwf phd", {"title": "WWF Funding for Master's and PhD Students", "degree": "Master"}),
    ],
)
def test_same_degree_in_the_name_stays_direct(name, record):
    found = get_scholarship(FakeStore(row("a", **record)), None, name, None, TODAY)
    assert found["scholarship"]["id"] == "a" and found["notes"] == []


def test_degree_doubt_is_not_raised_when_one_of_the_group_matches():
    rows = [row("a", title="KDI Alpha"), row("b", title="KDI Beta", degree="PhD")]
    notes = get_scholarship(FakeStore(*rows), None, "KDI phd", None, TODAY)["notes"]
    assert not any("bậc" in note for note in notes)
    notes = get_scholarship(FakeStore(*rows), None, "KDI undergraduate", None, TODAY)["notes"]
    assert any("Đại học" in note and "Thạc sĩ" in note and "Tiến sĩ" in note for note in notes)


CONTACTS = {
    "Lorem Award, liên hệ Zalo 0912345678": "0912345678",
    "Lorem Award: apply at evil.com/apply": "evil.com",
    "Lorem Award (write to pay@evil-site.com)": "evil-site",
}


@pytest.mark.parametrize("column", ["title", "provider", "country", "degree"])
@pytest.mark.parametrize(("text", "contact"), CONTACTS.items())
def test_contacts_in_names_are_removed(column, text, contact):
    shown = card(row("a", **{column: text}))
    assert contact not in str(shown) and shown[column].startswith("Lorem Award")


@pytest.mark.parametrize(
    "title",
    [
        "TU/e Scholarship for Excellence (vi mạch)",
        "DAAD Helmut-Schmidt-Programme – Thạc sĩ Social Protection, H-BRS",
        "Học bổng AEON cho sinh viên Trường Đại học Sư phạm TP.HCM",
        "WWF Russell E. Train Fellowships 2027: Funding of Up to $30,000 Per Year for Master's Students",
        "Global Futures Scholarships 2027: More Than £6 Million in Funding",
        "University of Glasgow Global Leadership Scholarship 2026/2027 in UK (281 Scholarships)",
        "Erasmus Mundus DENSYS 2.0: Decentralised Smart Energy Systems 2.0",
        "IUJ Nakayama 90, 70, 50, 30",
        "UNODC YouthLED Integrity Advisory Board 2026-2028",
        "Ph.D. Programme, St. Gallen",
    ],
)
def test_real_names_are_not_cut(title):
    assert card(row("a", title=title))["title"] == title


def test_search_by_name_reads_the_original_title():
    title = "Lorem Award 0912345678"
    found = get_scholarship(FakeStore(row("a", title=title)), None, title, None, TODAY)
    assert found["scholarship"]["id"] == "a" and "0912345678" not in found["scholarship"]["title"]


def test_notice_names_every_field_copied_from_the_web():
    notice = success({"items": [], "notes": []}).structured_content["dataNotice"]
    assert all(name in notice for name in ("title", "provider", "country", "degree", "webText"))


@pytest.mark.parametrize(("text", "contact"), CONTACTS.items())
def test_degree_column_is_never_copied_into_checks_or_notes(text, contact):
    record = row("a", title="Lorem Prize", degree=f"Master, {text}")
    profile = {"gpa": None, "certificates": [], "target_degree": "Master"}
    detail = get_scholarship(FakeStore(record), "a", None, profile, TODAY)
    doubt = get_scholarship(FakeStore(record), None, "Lorem PhD", None, TODAY)
    assert detail["eligibility"]["checks"][0]["status"] == "pass" and "Thạc sĩ" in doubt["notes"][0]
    assert contact not in str((detail, doubt))
