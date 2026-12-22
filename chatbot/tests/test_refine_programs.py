"""Lọc kết quả trích chương trình học: điều kiện của học bổng không được thành điều kiện của chương trình."""

import copy

import pytest

from chatbot.enrich.program_mentions import is_excluded, is_named
from chatbot.enrich.programs import MAX_PROGRAMS
from chatbot.enrich.refine_programs import is_funding_page, official_pages, refine, university_of

MANCHESTER = "https://www.manchester.ac.uk/study/masters/fees-and-funding/masters-student-funding/"
COURSE = "https://www.uwa.edu.au/study/courses/master-of-data-science"

TEXTS = {"h": "# MSc Data\nOne year of study."}


def page(url: str, **changes) -> dict:
    program = {
        "name": "MSc Data", "university": None, "degree": {"value": "Master"},
        "tuition": {"value": 24000, "currency": "GBP", "period": "year"}, "intake": {"value": "2027"},
        "minIelts": {"value": 6.5}, "minGpa": None, "deadline": {"value": "2027-06-30"},
        "requirements": ["Công dân Uganda"],
        "evidence": {
            "name": "a", "degree": "a", "tuition": "b", "intake": "c", "minIelts": "d", "deadline": "e",
            "requirements": ["f"],
        },
    }  # fmt: skip
    return {"url": url, "sha256": "h", "programs": [program | changes]}


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        (MANCHESTER, True),
        ("https://www.nzscholarships.govt.nz/international-tertiary-students/", True),
        ("https://www.southampton.ac.uk/study/fees-funding/tuition", True),
        ("https://stipendiumhungaricum.hu/study-finder", True),
        (COURSE, False),
        ("https://www.bsg.ox.ac.uk/study/mpp/how-apply-mpp", False),
        ("https://uni.edu/courses/msc-refunded-energy", False),
    ],
)
def test_funding_pages(url, expected):
    assert is_funding_page(url, set()) is expected


def test_official_scholarship_page_counts_even_without_keywords():
    records = [{"fields": {"officialUrl": {"value": "https://uni.edu/global-excellence/"}}}, {"fields": {}}]
    official = official_pages(records)
    assert is_funding_page("http://www.uni.edu/global-excellence?x=1", official)
    assert not is_funding_page("https://uni.edu/global-excellence/courses", official)


def test_scholarship_conditions_are_dropped_and_tuition_stays():
    original = page(MANCHESTER)
    before = copy.deepcopy(original)
    refined, done = refine([original], set(), TEXTS)
    row = refined[0]["programs"][0]
    assert original == before
    assert (row["requirements"], row["deadline"], row["intake"], row["minIelts"]) == ([], None, None, None)
    assert row["tuition"]["value"] == 24000 and set(row["evidence"]) == {
        "name",
        "degree",
        "tuition",
        "university",
    }
    assert done["bỏ requirements"] == 1 and "bỏ minGpa" not in done
    assert refine(refined, set(), TEXTS) == (refined, {})


def test_university_from_domain_is_marked_and_never_overrides_the_page():
    row = refine([page(COURSE)], set(), TEXTS)[0][0]["programs"][0]
    assert row["university"] == {"value": "The University of Western Australia"}
    assert "tên miền uwa.edu.au" in row["evidence"]["university"]
    assert row["requirements"] == ["Công dân Uganda"] and row["deadline"]
    kept = refine([page(COURSE, university={"value": "UWA"})], set(), TEXTS)[0][0]["programs"][0]
    assert kept["university"] == {"value": "UWA"} and "university" not in kept["evidence"]
    assert university_of("https://www.bsg.ox.ac.uk/x") == ("University of Oxford", "ox.ac.uk")
    assert university_of("https://notuwa.edu.au/") is None


def test_failed_page_stays_failed():
    failed = {"url": COURSE, "sha256": "h", "programs": None}
    assert refine([failed], set(), TEXTS) == ([failed | {"partial": False}], {})


EXCLUDED_LIST = """## Scholarships
The scholarship covers the tuition fee of all master's programmes.
Students admitted to the following programmes are not eligible for scholarships:
- GLOCAL
- Joint Nordic Master's Programme in Environmental Law
## Programmes you can choose
- Master in Statistics
"""


@pytest.mark.parametrize(
    ("name", "text", "expected"),
    [
        ("GLOCAL", EXCLUDED_LIST, True),
        ("Joint Nordic Master’s Programme in Environmental Law", EXCLUDED_LIST, True),
        ("Master in Statistics", EXCLUDED_LIST, False),
        # Mất dấu gạch đầu dòng, câu dẫn không có dấu hai chấm
        ("MSc Law", "Programmes excluded from this award\nMSc Art\nMSc Law", True),
        ("MSc Law", "### Not eligible\nSee the list below.\n- MSc Law", True),
        ("MSc Law", "All programmes except MSc Law and MSc Art.", True),
        ("MSc Law", "- MSc Art (not eligible)\n- MSc Law", False),
        ("MSc Law", "Home students are not eligible. You can study MSc Law.", False),
        ("MSc Law", "Home students are not eligible.\n# MSc Law\nOne year.", False),
        ("Thạc sĩ Luật", "Học bổng không áp dụng cho các ngành:\n- Thạc sĩ Luật", True),
    ],
)
def test_programs_listed_as_excluded(name, text, expected):
    assert is_excluded(name, text) is expected


def test_name_must_be_written_that_way_in_the_page():
    slogan = "From medical innovations to civil engineering projects, we shape society."
    assert not is_named("Medical Innovations", slogan) and not is_named("Civil Engineering Projects", slogan)
    assert is_named("MSc Data Science", "Our **MSc  Data Science** starts in May")
    assert not is_named("MSc Data", "Our MSc Database course")


def test_heading_marks_inside_a_line_do_not_hide_the_name():
    assert is_named("BSc Accounting and Finance", "BSc ### Accounting and Finance 3 years")
    assert not is_named("BSc Accounting", "BSc Computing in C# and Accounting")


def test_refine_drops_excluded_and_unnamed_programs_and_flags_partial_lists():
    texts = {"h": EXCLUDED_LIST + "Great medical innovations."}
    row = page(COURSE)["programs"][0]
    names = ("GLOCAL", "Medical Innovations", "Master in Statistics")
    pages = [{"url": COURSE, "sha256": "h", "programs": [row | {"name": name} for name in names]}]
    refined, done = refine(pages, set(), texts)
    assert [item["name"] for item in refined[0]["programs"]] == ["Master in Statistics"]
    assert (
        refined[0]["partial"] is False and sum(v for k, v in done.items() if k.startswith("bỏ chương")) == 2
    )
    full = [pages[0] | {"programs": [row] * MAX_PROGRAMS}]
    assert refine(full, set(), TEXTS)[0][0]["partial"] is True
