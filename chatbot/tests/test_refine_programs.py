"""Lọc kết quả trích chương trình học: điều kiện của học bổng không được thành điều kiện của chương trình."""

import copy

import pytest

from chatbot.enrich.refine_programs import is_funding_page, official_pages, refine, university_of

MANCHESTER = "https://www.manchester.ac.uk/study/masters/fees-and-funding/masters-student-funding/"
COURSE = "https://www.uwa.edu.au/study/courses/master-of-data-science"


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
    return {"url": url, "programs": [program | changes]}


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
    refined, done = refine([original], set())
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
    assert refine(refined, set()) == (refined, {})


def test_university_from_domain_is_marked_and_never_overrides_the_page():
    row = refine([page(COURSE)], set())[0][0]["programs"][0]
    assert row["university"] == {"value": "The University of Western Australia"}
    assert "tên miền uwa.edu.au" in row["evidence"]["university"]
    assert row["requirements"] == ["Công dân Uganda"] and row["deadline"]
    kept = refine([page(COURSE, university={"value": "UWA"})], set())[0][0]["programs"][0]
    assert kept["university"] == {"value": "UWA"} and "university" not in kept["evidence"]
    assert university_of("https://www.bsg.ox.ac.uk/x") == ("University of Oxford", "ox.ac.uk")
    assert university_of("https://notuwa.edu.au/") is None


def test_failed_page_stays_failed():
    failed = {"url": COURSE, "programs": None}
    assert refine([failed], set()) == ([failed], {})
