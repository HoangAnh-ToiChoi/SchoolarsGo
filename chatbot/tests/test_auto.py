"""Máy tự duyệt: đủ ba phép kiểm mới qua. Học bổng trong test là bịa."""

from datetime import date

import pytest

from chatbot.enrich.auto import PAST_DEADLINE, decide, keep_human, names_award, sample
from chatbot.enrich.record import Extracted

TODAY = date(2026, 12, 23)
BLOG, SCHOOL = "https://blog.example/a", "https://uni.example/a"
QUOTE = "The deadline is 7 January 2027."
OFFICIAL = f"# Alba Northfield Scholarship\n{QUOTE}\n[Apply](https://apply.uni.example/form)"


def run_of(day="2027-01-07", quote=QUOTE, url=SCHOOL, **fields) -> dict:
    proof = {"deadlines": [{"quote": quote, "url": url}]} if day else {}
    deadlines = [{"kind": "application", "date": day, "appliesTo": ""}] if day else []
    evidence = {**proof, **fields.pop("evidence", {})}
    return Extracted(deadlines=deadlines, evidence=evidence, **fields).model_dump(mode="json")


def item(text=OFFICIAL, country="Sweden") -> dict:
    return {
        "title": "Alba Northfield Scholarship 2027",
        "country": country,
        "sourceUrl": BLOG,
        "officialUrl": SCHOOL,
        "officialFetch": "ok",
        "pages": [
            {"kind": "aggregator", "url": BLOG, "text": OFFICIAL},
            {"kind": "official", "url": SCHOOL, "text": text},
        ],
    }


def decided(first: dict, second: dict | None = None, kept: dict | None = None, **where) -> dict:
    return decide({"raw": first, "second": second or first, "kept": kept or first}, item(**where), TODAY)


def test_value_passing_all_checks_is_approved_with_the_official_source():
    fields = decided(run_of(applicationUrl="https://apply.uni.example/form"))
    assert fields["deadlines"] == {
        "status": "autoApproved",
        "value": [{"date": "2027-01-07", "appliesTo": "", "general": True}],
        "sources": [SCHOOL],
    }
    assert fields["applicationUrl"]["status"] == fields["officialUrl"]["status"] == "autoApproved"
    assert "cycle" not in fields


@pytest.mark.parametrize(
    "changes",
    [
        {"first": run_of(url=BLOG)},  # chỉ có trên bài tổng hợp
        {"first": run_of(quote="The deadline is January 7, 2027.")},  # không nguyên văn
        {"first": run_of(day="2027-02-07")},  # câu trích nói ngày khác
        {"first": run_of(), "second": run_of(day=None)},  # một lượt không thấy
        {"first": run_of(), "text": OFFICIAL.replace("Alba Northfield", "Vela")},  # trang của học bổng khác
    ],
)
def test_one_failed_check_leaves_the_field_waiting(changes):
    field = decided(**changes)["deadlines"]
    assert field["status"] == "pending" and field["value"] is None and field["suggestions"] and field["why"]


def test_official_only_run_can_approve_and_conflicts_go_to_a_person():
    blog, school = run_of(url=BLOG), run_of()

    def both(wide: dict, strict: dict) -> dict:
        parts = [{"raw": run, "second": run, "kept": run} for run in (wide, strict)]
        return decide(parts[0], item(), TODAY, parts[1])["deadlines"]

    assert both(blog, school)["status"] == "autoApproved"
    assert both(blog, run_of(day=None))["status"] == "pending"
    later = "Closes 9 March 2027."
    clash = decide(
        dict.fromkeys(("raw", "second", "kept"), school),
        item(text=f"{OFFICIAL}\n{later}"),
        TODAY,
        dict.fromkeys(("raw", "second", "kept"), run_of(day="2027-03-09", quote=later)),
    )["deadlines"]
    assert clash["status"] == "pending" and len(clash["suggestions"]) == 2


@pytest.mark.parametrize(
    ("day", "quote"),
    [
        ("2026-04-15", "Deadline: 15 April 2026."),
        ("2027-06-02", "Choose us as your firm or insurance choice before 2 June 2027."),
        ("2027-01-15", "Submit your application for studies by 15 January 2027."),
        ("2027-01-17", "Open until 17 January 2027 (00:00 Paris time)."),
        ("2027-05-01", "Apply before 1 May 2027."),
        ("2027-05-01", "Apply before Saturday, the 1st of May 2027."),
        ("2027-05-01", "Apply before May 1, 2027."),
    ],
)
def test_past_or_unrelated_dates_wait_for_a_person(day, quote):
    field = decided(run_of(day=day, quote=quote), text=f"{OFFICIAL}\n{quote}")["deadlines"]
    assert field["status"] == "pending" and field["suggestions"][0]["date"] == day


@pytest.mark.parametrize(
    "quote", ["Submit before 13:00 CET on 1 May 2027.", "Apply on or before 1 May 2027."]
)
def test_before_an_hour_or_including_the_day_is_still_that_day(quote):
    field = decided(run_of(day="2027-05-01", quote=quote), text=f"{OFFICIAL}\n{quote}")["deadlines"]
    assert field["status"] == "autoApproved"


def test_several_general_deadlines_wait_for_a_person():
    many = run_of()
    many["deadlines"].append({"kind": "application", "date": "2027-03-01", "appliesTo": ""})
    many["evidence"]["deadlines"].append({"quote": "Vela Award: 1 March 2027", "url": SCHOOL})
    field = decided(many, text=f"{OFFICIAL}\nVela Award: 1 March 2027")["deadlines"]
    assert field["status"] == "pending" and "nhiều hạn" in field["why"]


def test_login_page_is_not_approved_and_linked_quotes_still_match():
    login = "https://uni.example/study/login"
    fields = decided(run_of(applicationUrl=login), text=f"{OFFICIAL}\n[Log in]({login})")
    assert fields["applicationUrl"]["status"] == "pending"
    linked = OFFICIAL.replace(QUOTE, "The [deadline](https://uni.example/d) is 7 January 2027.")
    assert decided(run_of(), text=linked)["deadlines"]["status"] == "autoApproved"


def test_award_in_vietnam_always_asks_a_person():
    proof = {"eligibleForVietnam": [{"quote": QUOTE, "url": SCHOOL}]}
    first = run_of(eligibleForVietnam=True, evidence=proof)
    assert decided(first)["eligibleForVietnam"]["status"] == "autoApproved"
    assert decided(first, country="Vietnam")["eligibleForVietnam"]["status"] == "pending"


def test_human_decision_wins_and_sample_is_repeatable():
    human = {"deadlines": {"status": "approved", "value": [], "sources": []}}
    assert keep_human(decided(run_of()), human)["deadlines"]["status"] == "approved"
    records = [
        {"scholarshipId": str(number), "fields": {"degrees": {"status": "autoApproved", "value": [1, 2]}}}
        for number in range(20)
    ]
    assert len(sample(records)) == 4 and sample(records) == sample(records[::-1])
    assert sample([{"scholarshipId": "a", "fields": human}]) == set()


def test_hyphenated_award_name_is_found_on_its_page():
    assert names_award("VEGA-ALB North Connect 2027", "The VEGA-ALB North Connect award")
    assert not names_award("VEGA-ALB North Connect 2027", "The Orion award")


def test_news_page_is_never_the_official_page():
    source = item()
    source["pages"][1]["kind"] = "aggregator"
    run = run_of()
    assert (
        decide({"raw": run, "second": run, "kept": run}, source, TODAY)["officialUrl"]["status"] == "pending"
    )


def test_past_date_about_a_deposit_is_not_taken_as_a_closed_deadline():
    quote = "Pay the deposit by 29 May 2026."
    field = decided(run_of(day="2026-05-29", quote=quote), text=f"{OFFICIAL}\n{quote}")["deadlines"]
    assert field["status"] == "pending" and field["why"] != PAST_DEADLINE
