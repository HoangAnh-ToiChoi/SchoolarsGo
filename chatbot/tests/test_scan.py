"""Bộ rà học bổng đang mở. Tên trong test là tên bịa."""

from datetime import date

import pytest

from chatbot.enrich.scan import closed_reasons, duplicates, vietnam_reasons

TODAY = date(2026, 12, 23)


def row(key: str, title: str, country: str = "Sweden", deadline: str | None = None) -> dict:
    return {"id": key, "title": title, "country": country, "deadline": deadline}


def page(text: str, kind: str = "official") -> dict:
    return {"kind": kind, "url": "https://uni.example", "text": text}


def test_duplicates_by_name_or_official_page():
    rows = [
        row("a", "Alba Institute Northfield Scholarship 2027"),
        row("b", "Northfield Alba Institute Award 2027/2028 in Sweden (Fully Funded)"),
        row("c", "Alba Institute Pioneers in STEM Scholarship"),
        row("d", "Northfield Alba Institute Scholarship", country="Norway"),
        row("e", "Vela Grant"),
        row("f", "Kingdom Excellence Programme"),
        # Trang gom chung của trường, không trùng với từng suất
        row("g", "Alba Scholarships 2027"),
    ]
    found = duplicates(rows, {"e": "https://x.example/p", "f": "https://x.example/p"})
    assert [pair["ids"] for pair in found] == [["a", "b"], ["e", "f"]]
    assert found[1]["why"] == "cùng trang chính thức"


@pytest.mark.parametrize(
    ("title", "deadline", "text", "count"),
    [
        ("Alba 2027", None, "Applications for the 2026 round are now closed.", 1),
        ("Alba 2027", None, "Application deadline: 30 June 2026", 1),
        # Còn một hạn chưa qua thì chưa kết luận
        ("Alba 2027", None, "Deadline: 30 June 2026\nDeadline: 30 June 2027", 0),
        ("Alba 2027", None, "Can I apply if the deadline has passed?", 0),
        ("Alba 2026", None, "Welcome", 1),
        ("Alba 2026", "2027-01-31", "Welcome", 0),
        ("Alba 2026-27", None, "Results on 1 May 2026", 0),
    ],
)
def test_closed_reasons(title, deadline, text, count):
    assert len(closed_reasons(row("a", title, deadline=deadline), [page(text)], TODAY)) == count


@pytest.mark.parametrize(
    ("text", "count"),
    [
        ("Applicants must be citizens of Norway.", 1),
        ("Only nationals of Laos, Vietnam and Peru can apply.", 0),
        ("Open to citizens of all countries.", 0),
        ("Open to citizens of ASEAN countries.", 0),
        ("Applicants must be citizens of one of the eligible countries.", 0),
        ("Applicants need a passport.", 0),
    ],
)
def test_vietnam_reasons(text, count):
    assert len(vietnam_reasons(row("a", "Alba"), [page(text)])) == count


def test_award_hosted_in_vietnam_is_flagged_for_a_person():
    assert "Việt Nam" in vietnam_reasons(row("a", "Alba", country="Vietnam"), [])[0]
