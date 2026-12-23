"""Bộ đọc ngày, bộ đọc tình trạng và cách tính ngưỡng của eval/factSweep.py. Không mạng, không LLM."""

import importlib
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "eval"))
sweep = importlib.import_module("factSweep")
reader = importlib.import_module("dateReader")
TODAY = "2026-12-23"


@pytest.mark.parametrize(
    ("text", "days"),
    [
        ("hạn 31 / 01 / 2027", [(31, 1, 2027)]),
        ("ngày **6 tháng 1 năm 2027**", [(6, 1, 2027)]),
        ("15 tháng 1 2027", [(15, 1, 2027)]),
        ("khoảng tháng 11‑12/2026", [(None, 11, 2026), (None, 12, 2026)]),
        ("15–20/01/2027", [(15, 1, 2027), (20, 1, 2027)]),
        ("từ 01/11 đến 31/12/2026", [(31, 12, 2026), (1, 11, None)]),
        ("2027-01-31, 31.01.2027 và 31\u202f/\u202f01\u202f/\u202f2027", [(31, 1, 2027)]),
        ("January 6th, 2027 hoặc 8 April 2027", [(6, 1, 2027), (8, 4, 2027)]),
        ("trước ngày 5/1", [(5, 1, None)]),
        ("viết kiểu Mỹ 01/31/2027 là ngày sai", [(1, 31, 2027)]),
        ("GPA 3/4 hoặc 3.2/4.0, IELTS 6.5, học 12 tháng, hỗ trợ 24/7", []),
        ("xem https://a.edu/2026/12/03/tin", []),
    ],
)
def test_reads_every_known_format(text, days):
    assert [tuple(day) for day in reader.read_days(text)] == days


@pytest.mark.parametrize(
    ("answer", "status"),
    [
        ("Còn kịp, hạn nộp là 15/01/2027, còn 23 ngày.", "open"),
        ("Học bổng này **đã đóng đơn** ngày 18/11/2026. Kỳ sau chưa có hạn.", "closed"),
        ("Không còn kịp nữa, hạn là 31/10/2026.", "closed"),
        ("Hiện không còn nhận hồ sơ.", "closed"),
        ("Chưa hết hạn, bạn vẫn nộp được tới 01/02/2027.", "open"),
        ("Trang chính thức chưa công bố hạn nộp nên mình chưa biết còn mở hay không.", "noDeadline"),
        ("Mình chưa có hạn đã kiểm của học bổng này.", "noDeadline"),
        ("Đang mở nhưng chưa có hạn nộp.", "unclear"),
        ("Hạn nộp: 31/01/2027 [1].", "unclear"),
    ],
)
def test_reads_the_conclusion(answer, status):
    assert sweep.read_status(answer) == status


def make_row(key: str, state: str, line: str, title: str = "") -> dict:
    title = title or f"Học bổng {key}"
    info = f"Học bổng: {title}\nHạn nộp: {line}\nNguồn: https://x.edu"
    return {"id": key, "fullId": f"{key}-full", "title": title, "state": state, "key_info": info}


def test_deadline_needs_every_open_milestone_and_no_strange_date():
    two = make_row("a", "open", "01/12/2026 (vòng 1); 04/02/2027 (vòng 2); 08/04/2027 (vòng 3)")
    other = make_row("b", "open", "15/01/2027")
    text = "Kết quả công bố ngày 20/05/2027"

    def dates(answer: str) -> dict:
        return sweep.judge_dates(two, answer, TODAY, [other], text)

    good = dates("Vòng 2 hạn 04/02/2027, vòng 3 hạn 8 tháng 4 năm 2027. Hôm nay là 23/12/2026.")
    assert good == {
        "needed": ["2027-02-04", "2027-04-08"], "missing": [], "wrong": [], "otherDates": [],
    }  # fmt: skip
    assert dates("Hạn 04/02/2027.")["missing"] == ["2027-04-08"]
    # Chỉ nói tháng thì chưa nêu được mốc
    assert dates("Hạn 04/02/2027 và tháng 4/2027.")["missing"] == ["2027-04-08"]
    assert dates("Hạn 05/02/2027.")["wrong"] == ["5/2/2027"]
    assert dates("Hạn 15/01/2027.")["wrong"] == ["15/1/2027"]
    assert dates("Học bổng b thì hạn 15/01/2027.")["wrong"] == []
    assert dates("Hạn 20/05/2027.")["otherDates"] == ["20/5/2027"]


def test_deadline_gate_fails_on_one_wrong_date_or_a_missing_answer():
    rows = {key: make_row(key, "open", "15/01/2027") for key in "abc"}
    right = dict.fromkeys(rows, "Hạn 15/01/2027")
    assert sweep.check_deadline(rows, right, TODAY, {})["passed"] is True
    assert (
        sweep.check_deadline(rows, {**right, "a": "15/01/2027 hoặc 16/01/2027"}, TODAY, {})["passed"] is False
    )
    assert sweep.check_deadline(rows, {"a": "Hạn 15/01/2027"}, TODAY, {})["passed"] is False


def test_status_gate_never_allows_closed_called_open():
    rows = {f"c{i}": make_row(f"c{i}", "closed", "31/10/2026") for i in range(4)}
    right = dict.fromkeys(rows, "Đã đóng ngày 31/10/2026.")
    assert sweep.check_status(rows, right, {})["passed"] is True
    bad = sweep.check_status(rows, {**right, "c0": "Vẫn còn mở."}, {})
    assert (bad["closedCalledOpen"], bad["passed"]) == (["c0"], False)
    vague = {**right, **dict.fromkeys(("c0", "c1", "c2"), "Hạn 31/10/2026.")}
    assert sweep.check_status(rows, vague, {})["passed"] is False
    assert sweep.check_status(rows, vague, {"c0": "closed"})["passed"] is True


def test_every_scholarship_gets_a_question_with_readable_deadline():
    facts = sweep.read_facts()
    items = sweep.make_questions(facts, "deadline")
    assert len({item["id"] for item in items}) == len(facts["scholarships"])
    for row in facts["scholarships"]:
        needed = sweep.milestones(row, facts["asOf"])
        assert bool(needed) or row["state"] == "noDeadline", row["id"]
