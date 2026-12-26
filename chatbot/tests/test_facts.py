"""Trích lần 3: model chỉ trỏ dòng và phân loại, code kiểm rồi kết luận."""

from datetime import date

import httpx
import pytest

from chatbot.enrich.ask import BudgetReached, Ledger, ask
from chatbot.enrich.consensus import agree, extract_twice
from chatbot.enrich.facts import Numbers, People, application_url, collect, link_table, to_record
from chatbot.enrich.lines import number_pages
from chatbot.enrich.record import Extracted

BLOG, SCHOOL = "https://blog.example/a", "https://uni.example/a"
PAGES = [
    {
        "kind": "aggregator",
        "url": BLOG,
        "text": "# Alba Award\nApply by January 07, 2026\nOpen to international students\n"
        "Level: Bachelor, Master\n## Eligible countries\n- Laos\n- Vietnam\n## Other\n- Peru",
    },
    {
        "kind": "official",
        "url": SCHOOL,
        "text": "# Alba\nThe deadline is 7 January 2027 for all applicants.\nFor Medicine: 1 March 2027\n"
        "Master's students receive 10,000 GBP.\nKeep a GPA of 3.5 to renew; IELTS 6.5 to apply\n"
        "[Apply here](https://apply.uni.example/form) or [about the award](https://uni.example/award)",
    },
]
EMPTY_NUMBERS = {"deadlines": [], "cycle": None, "minIelts": [], "minGpa": [], "amounts": []}
EMPTY_PEOPLE = {"degrees": [], "audience": None, "applicationLink": None}


def line_of(source, text: str) -> int:
    return next(i for i, line in enumerate(source.lines, start=1) if text in line.text)


def record(numbers: dict | None = None, people: dict | None = None):
    source = number_pages(PAGES)

    def cite(facts: dict) -> dict:
        def fix(value):
            if isinstance(value, dict):
                found = [line_of(source, value["at"])] if "at" in value else []
                rest = {key: fix(item) for key, item in value.items() if key != "at"}
                return {**rest, "lines": found} if found else rest
            return [fix(item) for item in value] if isinstance(value, list) else value

        return fix(facts)

    box = collect(
        source,
        Numbers(**{**EMPTY_NUMBERS, **cite(numbers or {})}),
        People(**{**EMPTY_PEOPLE, **cite(people or {})}),
    )
    return to_record(box, None), box.issues


def deadline(day: str, at: str, scope: str = "", use: str = "scholarship") -> dict:
    return {"date": day, "use": use, "appliesTo": scope, "at": at}


def test_official_page_wins_and_quotes_are_verbatim():
    old = deadline("January 07, 2026", "Apply by")
    found, issues = record({"deadlines": [old, deadline("2027-01-07", "7 January 2027")]})
    assert [str(item.date) for item in found.deadlines] == ["2027-01-07"] and not issues
    assert found.evidence["deadlines"][0].url == SCHOOL
    assert found.evidence["deadlines"][0].quote == "The deadline is 7 January 2027 for all applicants."
    alone, _ = record({"deadlines": [old]})
    assert [str(item.date) for item in alone.deadlines] == ["2026-01-07"]


def test_unproven_or_vague_dates_are_reported_not_silently_lost():
    found, issues = record(
        {"deadlines": [deadline("2027-05-05", "7 January 2027"), deadline("December", "7 January 2027")]}
    )
    assert found.deadlines == [] and len(issues) == 2
    other, issues = record({"deadlines": [deadline("2027-01-07", "7 January 2027", use="admission")]})
    assert other.deadlines == [] and not issues


def test_renewal_grades_and_missing_lines_are_dropped():
    score = {"value": 3.5, "scale": 4, "when": "toKeep", "appliesTo": "", "at": "Keep a GPA"}
    ielts = {"value": 6.5, "scale": 9, "when": "toApply", "appliesTo": "", "at": "Keep a GPA"}
    found, _ = record({"minGpa": [score], "minIelts": [ielts]})
    assert found.minGpa == [] and found.minIelts[0].value == 6.5
    lost, issues = record(people={"degrees": [{"level": "Master", "lines": [999]}]})
    assert lost.degrees == [] and "không tồn tại" in issues[0]


@pytest.mark.parametrize(
    ("kind", "at", "expected"),
    [
        ("everyone", "Open to international", True),
        ("everyone", "Level: Bachelor", None),
        # Danh sách nước nằm rải dưới tiêu đề: code tìm dòng Vietnam trong đúng danh sách
        ("namedCountries", "Eligible countries", True),
        ("namedCountries", "Other", None),
        ("unclear", "Open to international", None),
    ],
)
def test_vietnam_is_concluded_only_from_clear_words(kind, at, expected):
    found, _ = record(people={"audience": {"kind": kind, "at": at}})
    assert found.eligibleForVietnam is expected


def test_only_form_or_portal_links_are_application_links():
    links = link_table(number_pages(PAGES))
    form = next(key for key, text in links.items() if "apply.uni" in text)
    assert application_url(links, form) == "https://apply.uni.example/form"
    assert application_url({"k1": "Apply Now → https://uni.example/award"}, "k1") is None
    assert application_url(links, "k99") is None and application_url(links, None) is None


def test_agree_keeps_common_values_and_the_narrower_scope():
    def one(day: str, scope: str, **fields):
        return Extracted(deadlines=[{"kind": "application", "date": day, "appliesTo": scope}], **fields)

    same, issues = agree(one("2027-01-07", "", cycle="2027"), one("2027-01-07", "Medicine", cycle="2026"))
    assert same.deadlines[0].appliesTo == "Medicine" and same.deadlineStatus == "varies"
    assert same.cycle is None and len(issues) == 1
    none, issues = agree(one("2027-01-07", ""), one("2028-01-07", ""))
    assert none.deadlines == [] and none.deadlineStatus is None and len(issues) == 2


def test_second_pass_reads_pages_in_another_order():
    seen = []

    def fake(system, user, shape, seed):
        seen.append((user.index("Apply by"), user.index("for all applicants"), seed))
        return shape(**(EMPTY_NUMBERS if shape is Numbers else EMPTY_PEOPLE))

    row = extract_twice({"scholarshipId": "a", "title": "Alba", "pages": PAGES}, fake)
    assert seen[0][0] < seen[0][1] and seen[2][0] > seen[2][1] and seen[0][2] != seen[2][2]
    assert Extracted(**row["kept"]) == Extracted()


def test_ledger_stops_before_the_next_paid_call(tmp_path):
    calls = []

    def handler(request):
        calls.append(request)
        content = '{"degrees": [], "audience": null, "applicationLink": null}'
        usage = {"prompt_tokens": 1_000_000, "completion_tokens": 0}
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}], "usage": usage})

    ledger = Ledger(tmp_path / "spend.jsonl", 0.3)
    with httpx.Client(base_url="http://llm/v1/", transport=httpx.MockTransport(handler)) as client:
        _, cost = ask(client, ledger, "openai/gpt-oss-120b", "s", "u", People, 1)
        assert cost == pytest.approx(0.33)
        with pytest.raises(BudgetReached):
            ask(client, ledger, "openai/gpt-oss-120b", "s", "u", People, 1)
    assert len(calls) == 1


def test_dates_are_real_dates():
    found, _ = record({"deadlines": [deadline("2027-03-01", "For Medicine", "Medicine")]})
    assert found.deadlines[0].date == date(2027, 3, 1) and found.deadlines[0].appliesTo == "Medicine"


def test_rate_limit_is_waited_out(monkeypatch, tmp_path):
    waits, left = [], [429] * 6
    monkeypatch.setattr("chatbot.enrich.ask.time.sleep", waits.append)

    def handler(request):
        if left:
            return httpx.Response(left.pop(), headers={"retry-after": "7"})
        content = '{"degrees": [], "audience": null, "applicationLink": null}'
        usage = {"prompt_tokens": 1, "completion_tokens": 1}
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}], "usage": usage})

    ledger = Ledger(tmp_path / "spend.jsonl", 1.0)
    with httpx.Client(base_url="http://llm/v1/", transport=httpx.MockTransport(handler)) as client:
        found, _ = ask(client, ledger, "openai/gpt-oss-120b", "s", "u", People, 1)
    assert found == People(**EMPTY_PEOPLE) and waits == [7.0] * 6
