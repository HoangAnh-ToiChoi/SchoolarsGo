"""Giá trị v2 lấy đúng theo quyết định của người duyệt."""

import pytest

from chatbot.enrich.approve import approve, label_score

URL = "https://uni.edu/a"
KEPT = {
    "deadlines": [
        {"kind": "application", "date": "2027-01-31", "appliesTo": "Y khoa"},
        {"kind": "application", "date": "2027-05-15", "appliesTo": "all"},
    ],
    "evidence": {"deadlines": [{"url": URL, "quote": "q"}, {"url": URL, "quote": "q2"}]},
}
RESULTS = [{"scholarshipId": "abcdefgh-1", "title": "A", "kept": KEPT}]


def decide(field: str, suggested: str, verdict: str = "Đúng", fix: str | None = None) -> dict:
    return {
        "scholarshipId": "abcdefgh",
        "field": field,
        "suggested": suggested,
        "verdict": verdict,
        "fix": fix,
    }


def fields(*decisions, notes=None) -> dict:
    return approve(RESULTS, list(decisions), notes or {}, "2026-12-23")[0]["fields"]


def test_deadline_keeps_its_scope():
    found = fields(decide("deadlines", "2027-01-31"), decide("deadlines", "2027-05-15"))["deadlines"]
    assert found["value"] == [
        {"date": "2027-01-31", "appliesTo": "Y khoa", "general": False},
        {"date": "2027-05-15", "appliesTo": "", "general": True},
    ]
    assert found["sources"] == [URL]


def test_blank_approved_stays_blank_not_no():
    found = fields(decide("eligibleForVietnam", "None"), decide("deadlines", ""))
    assert found["eligibleForVietnam"]["value"] is None and found["deadlines"]["value"] == []
    assert found["eligibleForVietnam"]["status"] == "approved"


def test_unsure_value_is_dropped_and_fix_replaces_suggestion():
    found = fields(
        decide("cycle", "2027", "Không chắc"), decide("eligibleForVietnam", "True", "Sai", "Không")
    )
    assert found["cycle"] == {"status": "unsure", "value": None, "sources": []}
    assert found["eligibleForVietnam"]["value"] is False
    with pytest.raises(ValueError, match="Có / Không"):
        fields(decide("eligibleForVietnam", "True", "Sai", "có lẽ"))


def test_fields_nobody_reviewed_and_open_status_are_left_out():
    assert set(fields(decide("open", "Còn hạn"), decide("cycle", "2027"))) == {"cycle"}


def test_note_and_contrary_source_are_kept():
    notes = {"abcdefgh": {"cycle": {"note": "nguồn trái chiều", "sourceUrl": "https://other.edu"}}}
    found = fields(decide("cycle", "2027"), notes=notes)["cycle"]
    assert found["note"] == "nguồn trái chiều" and found["sources"][0] == "https://other.edu"


def test_blank_cells_are_not_counted_as_correct_values():
    row = label_score(
        [decide("cycle", "None"), decide("cycle", "2027"), decide("cycle", "2026", "Sai", "2027")]
    )
    assert (row["cycle"]["correct"], row["cycle"]["wrong"], row["cycle"]["blankAccepted"]) == (1, 1, 1)
