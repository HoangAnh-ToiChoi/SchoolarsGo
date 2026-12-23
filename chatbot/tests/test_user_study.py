"""Số đo buổi dùng thử. Phiếu trong test là bịa."""

import runpy
from pathlib import Path

SCRIPT = runpy.run_path(str(Path(__file__).parent.parent / "eval/userStudy.py"))
sheet_rows, score = SCRIPT["sheet_rows"], SCRIPT["score"]


def filled(ai: str = "1", rule: str = "0", satisfaction: str = "4") -> list[dict]:
    return [
        {
            **row,
            "task": str(row["task"]),
            "correct": ai if row["version"] == "ai" else rule,
            "seconds": "60",
            "satisfaction": satisfaction,
        }
        for row in sheet_rows(5)
    ]


def test_order_of_versions_alternates_between_participants():
    rows = sheet_rows(6)
    assert len(rows) == 6 * 2 * 5
    assert rows[0]["version"] == "ai" and rows[10]["version"] == "rule"


def test_passes_when_right_often_enough_better_than_rules_and_liked():
    result = score(filled())
    assert result["passed"] and result["overall"]["ai"]["correctShare"] == 1
    assert result["byParticipant"]["P2"]["rule"]["correct"] == 0


def test_each_gate_can_fail_alone():
    assert score(filled(rule="1"))["gates"] == {"correct": True, "beatsRules": False, "satisfaction": True}
    assert score(filled(satisfaction="3"))["gates"]["satisfaction"] is False


def test_blank_or_missing_rows_are_reported_not_scored():
    rows = filled()
    rows[0]["correct"] = ""
    assert "correct" in score(rows)["errors"][0]
    assert "thiếu 1 dòng" in score(filled()[1:])["errors"][0]
