"""Trang chấm mù và cách tính cổng 2, 3, 4 của eval/humanScore.py."""

import importlib.util
import json
from pathlib import Path

import pytest

EVAL = Path(__file__).resolve().parents[1] / "eval"
spec = importlib.util.spec_from_file_location("humanScore", EVAL / "humanScore.py")
human = importlib.util.module_from_spec(spec)
spec.loader.exec_module(human)

ITEMS = [
    {
        "id": f"t{number:03d}", "category": "compare" if number % 5 == 0 else "oneFact", "question": "hỏi",
        "history": [], "mustHave": ["ý"], "answer": "mẫu",
    }
    for number in range(1, 151)
]  # fmt: skip


@pytest.fixture
def results(tmp_path, monkeypatch):
    monkeypatch.setattr(human, "HERE", tmp_path)

    def write(run: str, rows: list[dict], stage: str = "generate") -> None:
        folder = tmp_path / "results" / run
        folder.mkdir(parents=True, exist_ok=True)
        (folder / f"{stage}.jsonl").write_text("".join(json.dumps(row) + "\n" for row in rows), "utf-8")

    return write


def grades(ai_wrong: set[str], rule_right: set[str], style: int = 5) -> list[dict]:
    rows = []
    for code, (run, key) in human.blind_order(ITEMS, "ai", "rule").items():
        right = key not in ai_wrong if run == "ai" else key in rule_right
        rows.append({"id": code, "verdict": "Đúng" if right else "Sai", "style": style, "note": ""})
    return rows


def test_sample_keeps_the_mix_and_never_changes():
    sample = human.pick_sample(ITEMS)
    assert len(set(sample)) == 50 and sample == human.pick_sample(list(reversed(ITEMS)))
    assert sum(int(key[1:]) % 5 == 0 for key in sample) == 10


def test_real_questions_give_fifty_from_every_group():
    items = human.read_lines(EVAL / "testV2.jsonl")
    sample = set(human.pick_sample(items))
    assert len(sample) == 50
    assert {item["category"] for item in items if item["id"] in sample} == {i["category"] for i in items}


def test_page_hides_which_system_answered(results, tmp_path):
    turn = {"error": None, "answer": "trả lời </script><b>"}
    results("ai", [{"id": item["id"], **turn} for item in ITEMS])
    results("rule", [{"id": item["id"], **turn} for item in ITEMS])
    page = tmp_path / "cham.html"
    human.write_page(ITEMS, "ai", "rule", page)
    text = page.read_text("utf-8")
    data = json.loads(text.split('type="application/json">')[1].split("</script>")[0])
    assert len(data["items"]) == 200
    assert set(data["items"][0]) == {"id", "question", "history", "mustHave", "sample", "reply"}
    assert "</script><b>" not in text
    with pytest.raises(SystemExit):
        human.write_page(ITEMS, "ai", "rule", page)


def test_page_needs_every_answer(results, tmp_path):
    results("ai", [{"id": "t001", "error": None, "answer": "x"}])
    results("rule", [])
    with pytest.raises(SystemExit, match="Thiếu"):
        human.write_page(ITEMS, "ai", "rule", tmp_path / "cham.html")


def test_gates_pass_at_the_threshold_and_fail_below(results):
    sample = human.pick_sample(ITEMS)
    outside = [item["id"] for item in ITEMS if item["id"] not in sample]
    twenty, twenty_one = set(outside[:20]), set(outside[:21])
    result = human.score(ITEMS, "ai", "rule", grades(twenty, set(sample[:30])))
    assert result["right"]["right"] == 130 and result["passed"] is True
    assert result["againstRules"] | {"p": 0} == {
        "n": 50, "right": 50, "baselineRight": 30, "better": 20, "worse": 0, "p": 0,
    }  # fmt: skip
    assert human.score(ITEMS, "ai", "rule", grades(twenty_one, set()))["gates"]["right"] is False
    assert human.score(ITEMS, "ai", "rule", grades(set(), set(sample[:31])))["gates"]["beatsRules"] is False
    assert human.score(ITEMS, "ai", "rule", grades(set(), set(), style=4))["gates"]["style"] is False


def test_unfinished_grading_is_not_scored(results):
    rows = grades(set(), set())
    rows[0]["style"] = 0
    rows[1]["verdict"] = ""
    result = human.score(ITEMS, "ai", "rule", rows[:-1])
    assert result == {"passed": False, "waiting": ["c001", "c002", "c200"]}


def test_reports_where_the_ai_judge_disagrees(results):
    judged = [{"id": "t001", "correctness": "correct"}, {"id": "t002", "correctness": "partial"}]
    results("ai", [*judged, {"id": "t003", "correctness": "correct"}], stage="judge")
    agreement = human.score(ITEMS, "ai", "rule", grades({"t001"}, set()))["judge"]
    assert agreement == {
        "n": 3, "same": 1, "judgeRightHumanWrong": ["t001"], "judgeWrongHumanRight": ["t002"],
    }  # fmt: skip


def test_wilson_matches_the_number_in_the_spec():
    assert human.wilson(130, 150) == pytest.approx([0.803, 0.912], abs=0.001)
    # Cận dưới của 0/30 tính ra -0.0, in ra thành "-0.0%"
    assert str(human.wilson(0, 30)) == "[0.0, 0.1135]"
