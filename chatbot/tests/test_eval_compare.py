"""So theo cặp, chấm giá trị bằng máy, và cầu nối sang chat cũ theo luật (chạy Node thật, dữ liệu giả)."""

import shutil

import pytest

from chatbot.evaluation.compare import bootstrap_ci, mcnemar_p, paired
from chatbot.evaluation.facts import fact_score, has_value
from chatbot.evaluation.rule_baseline import BACKEND, run_rule_chat


def test_mcnemar_exact():
    assert mcnemar_p(0, 0) == 1.0
    assert mcnemar_p(5, 0) == pytest.approx(0.0625)
    assert mcnemar_p(3, 3) == 1.0


def test_paired_uses_shared_questions_only():
    result = paired({"a": 1.0, "b": 1.0, "c": 0.0}, {"a": 0.0, "b": 1.0, "d": 1.0})
    assert (result["n"], result["onlyOne"], result["better"], result["worse"]) == (2, 2, 1, 0)
    assert result["difference"] == 0.5 and result["mcnemarP"] == 1.0
    # MRR không phải 0/1: không có McNemar
    assert "mcnemarP" not in paired({"a": 0.5}, {"a": 1.0})
    assert paired({"a": 1.0}, {"b": 1.0}) is None


def test_bootstrap_is_reproducible():
    differences = [1.0, 0.0, 0.0, -1.0, 1.0]
    assert bootstrap_ci(differences, 500) == bootstrap_ci(differences, 500)
    assert bootstrap_ci([0.0] * 5, 100) == (0.0, 0.0)


@pytest.mark.parametrize(
    ("answer", "field", "value", "expected"),
    [
        ("Hạn nộp 5/7/2027.", "deadline", "2027-07-05", True),
        ("Hạn 05/07/2027", "deadline", "2027-07-05", True),
        ("ngày 5 tháng 7 năm 2027", "deadline", "2027-07-05", True),
        ("2027-07-05", "deadline", "2027-07-05", True),
        ("Hạn 07/05/2027", "deadline", "2027-07-05", False),
        ("IELTS tối thiểu 6.0", "min_ielts", 6, True),
        ("IELTS tối thiểu 6,5", "min_ielts", 6.5, True),
        ("IELTS 6.5", "min_ielts", 6, False),
        ("GPA 3.5/4.0", "min_gpa", 3.5, True),
        # Thang điểm và ngày tháng không được tính là giá trị
        ("GPA 3.5/4.0", "min_gpa", 4, False),
        ("Hạn 6/1/2027", "min_ielts", 6, False),
        # Trang nguồn ghi thang 10, thang 100, còn `facts` đã quy về thang 4
        ("GPA tối thiểu 8/10", "min_gpa", 3.2, True),
        ("phải trên 75/100", "min_gpa", 3.0, True),
        ("Hạn 03/01/2027, GPA 7.5/10", "min_gpa", 3.2, False),
        ("học bổng toàn phần", "coverage", "Full", True),
    ],
)
def test_has_value(answer, field, value, expected):
    assert has_value(answer, field, value) is expected


def test_fact_score_needs_the_right_source():
    item = {"facts": [{"scholarshipId": "a", "field": "min_ielts", "value": 6}], "expectRefusal": False}
    assert fact_score(item, "IELTS 6.0", {"a"}) is True
    assert fact_score(item, "IELTS 6.0", {"b"}) is False
    assert fact_score({**item, "facts": []}, "IELTS 6.0", {"a"}) is None


NODE_READY = shutil.which("node") and (BACKEND / "node_modules").exists()


@pytest.mark.skipif(not NODE_READY, reason="cần node + ScholarGo-api/node_modules")
def test_rule_chat_runs_the_real_service():
    def row(key: str, **fields) -> dict:
        base = {
            "id": key, "title": f"HB {key}", "slug": key, "provider": "P",
            "country": "Japan", "degree": "Master",
            "amount": None, "currency": None, "deadline": "2027-02-01T00:00:00", "min_gpa": None,
            "min_ielts": 6.0, "application_url": None, "is_active": True,
        }  # fmt: skip
        return {**base, **fields}

    rows = [
        row("later", deadline="2027-03-01T00:00:00"),
        row("soon"),
        row("noDate", deadline=None, degree="Any"),
        row("closed", deadline="2026-12-21T00:00:00"),
        row("off", is_active=False),
        row("phd", degree="PhD"),
        row("two", degree="Bachelor, Master", deadline="2027-04-01T00:00:00"),
        row("noMaster", degree="Bachelor, PhD"),
        row("noDegree", degree=None),
        row("hard", min_ielts=7.5),
    ]
    items = [
        {"id": "q1", "question": "học bổng thạc sĩ ở Nhật IELTS 6.5", "history": []},
        {"id": "q2", "question": "thời tiết hôm nay", "history": []},
        {"id": "q3", "question": "học bổng Canada", "history": []},
    ]
    found, guide, missing = run_rule_chat(rows, items, "2026-12-22")
    assert found["ids"] == ["soon", "later", "two", "noDate"] and "1/2/2027" in found["answer"]
    assert (guide["kind"], guide["ids"]) == ("guide", [])
    assert (missing["kind"], missing["ids"]) == ("notFound", [])
