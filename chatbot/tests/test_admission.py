"""Hạn nộp đơn vào trường và cột `deadlines`. Trang và học bổng trong test là bịa."""

from datetime import date

from chatbot.cli.build_v2 import checked_dates
from chatbot.data.sync_db import COLUMNS, row_params
from chatbot.enrich.admission import Admissions, find_admissions, mentions_admission, rough_note
from chatbot.enrich.v2rows import deadline_list, fix_admissions, to_row

TODAY = date(2026, 12, 23)
URL = "https://uni.example/a"
TEXT = (
    "# Alba Scholarship\n"
    "Application for admission closes on 15 January 2027.\n"
    "Scholarship applications close on 1 February 2027.\n"
    "University application opens for round two in November-December 2026."
)


def item(text=TEXT, kind="official"):
    return {"title": "Alba", "pages": [{"kind": kind, "url": URL, "text": text}]}


def answering(*runs):
    replies = iter(runs)

    def ask(system, user, shape, seed):
        return Admissions(deadlines=next(replies))

    return ask


def fact(day, line, applies=""):
    return {"lines": [line], "date": day, "appliesTo": applies}


def test_only_pages_that_date_an_admission_application_are_asked():
    assert mentions_admission(TEXT)
    assert not mentions_admission("Scholarship applications close on 1 February 2027.")
    assert not mentions_admission("Apply for admission first.\n\n\n\nThe fair is on 1 May 2027.")


def test_keeps_dates_both_passes_report_and_the_line_proves():
    good = [fact("2027-01-15", 2), fact("November-December 2026", 4)]
    first = [*good, fact("2027-02-01", 3), fact("2027-03-01", 2)]
    found = find_admissions(item(), answering(first, [*good, fact("2027-03-01", 2)]), TODAY)
    assert [(entry["date"], entry["note"]) for entry in found] == [
        ("2027-01-15", ""),
        (None, "khoảng tháng 11–12/2026"),
    ]
    assert found[0]["sources"] == [URL]


def test_drops_aggregator_pages_and_last_cycle_dates():
    both = [fact("2027-01-15", 2)]
    assert find_admissions(item(kind="aggregator"), answering(both, both), TODAY) == []
    old = [fact("2026-01-15", 1)]
    text = "Admission deadline: 15 January 2026."
    assert find_admissions(item(text), answering(old, old), TODAY) == []


def test_rough_period_across_new_year():
    assert rough_note("December-January 2027") == ("khoảng tháng 12/2026–1/2027", date(2027, 1, 31))
    assert rough_note("soon") is None


def test_column_keeps_every_milestone_with_its_kind():
    record = {"deadlines": [{"date": "2027-02-01", "appliesTo": ""}]}
    school = [
        {"date": "2027-01-15", "appliesTo": "", "note": "", "sources": [URL]},
        {"date": None, "appliesTo": "vòng 2", "note": "khoảng tháng 3/2027", "sources": [URL]},
    ]
    entries = deadline_list(record, school)
    assert [(e["date"], e["kind"]) for e in entries] == [
        ("2027-01-15", "admission"),
        ("2027-02-01", "scholarship"),
        (None, "admission"),
    ]
    full = {
        **record,
        "scholarshipId": "00000000-0000-0000-0000-000000000001",
        "title": "Alba",
        "officialUrl": URL,
    }
    row = to_row(full, None, {"admissions": school, "checkedAt": "2026-12-23"}, TODAY)
    assert row.deadline_checked_at == "2026-12-23" and len(row.deadlines) == 3
    # Hạn trường không thay cột `deadline` dùng để lọc còn mở
    assert row.deadline == "2027-02-01"
    stored = row_params(row)[COLUMNS.index("deadlines")]
    assert stored.obj[0]["kind"] == "admission"


def test_checked_date_is_the_review_day_or_the_fetch_day_never_the_build_day():
    records = [{"scholarshipId": key, "fields": {"deadlines": {"sources": [URL]}}} for key in ("a", "b")] + [
        {"scholarshipId": "c", "fields": {}}
    ]
    pages = {URL: {"status": "ok", "fetchedAt": "2026-12-20T01:00:00+00:00"}}
    owner = {"b": {"decidedAt": "2026-12-23", "fields": {"deadlines": {}}}}
    assert checked_dates(records, owner, pages) == {"a": "2026-12-20", "b": "2026-12-23"}


def test_hand_fixes_drop_annotate_and_add_without_touching_the_raw_output():
    raw = {"a": [{"date": "2027-01-15", "appliesTo": "", "note": "", "sources": [URL]}]}
    raw["a"].append({**raw["a"][0], "date": "2027-02-01"})
    added = {"2027-03-01": {"sources": [URL]}}
    fixes = {"a": {"2027-02-01": None, "2027-01-15": {"note": "hạn muộn nhất"}}, "b": added}
    fixed = fix_admissions(raw, fixes)
    assert [(e["date"], e["note"]) for e in fixed["a"]] == [("2027-01-15", "hạn muộn nhất")]
    assert fixed["b"][0]["date"] == "2027-03-01" and len(raw["a"]) == 2
