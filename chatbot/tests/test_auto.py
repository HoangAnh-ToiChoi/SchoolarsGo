"""Máy tự duyệt: đủ ba phép kiểm mới qua. Học bổng trong test là bịa."""

import pytest

from chatbot.enrich.auto import decide, keep_human, sample
from chatbot.enrich.record import Extracted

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
    return decide({"raw": first, "second": second or first, "kept": kept or first}, item(**where))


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
