"""Bộ câu đo của phiên bản 2: luật kiểm, trang duyệt, kiểm văn phong."""

import importlib.util
import json
from pathlib import Path

import pytest

EVAL = Path(__file__).resolve().parents[1] / "eval"


def load(name: str):
    spec = importlib.util.spec_from_file_location(name, EVAL / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


checker, reviewer, style = load("checkV2Questions"), load("reviewV2Questions"), load("styleCheck")

ROW = {
    "title": "Học bổng A", "country": "Japan", "state": "open", "degree": "Any", "deadline": "2027-01-31",
    "currency": None, "amount": None, "min_ielts": 6.5, "min_gpa": None,
    "key_info": "Hạn nộp: 15/01/2027 (vòng 1)",
}  # fmt: skip
ITEM = {
    "id": "t001", "split": "test", "category": "oneFact", "question": "hạn nộp A", "history": [],
    "scholarshipIds": ["a"], "mustHave": ["hạn 15/01/2027"], "niceToHave": [], "answer": "", "note": "",
    "facts": [{"scholarshipId": "a", "field": "min_ielts", "value": 6.5}], "expectRefusal": False,
    "asOf": "2026-12-23",
}  # fmt: skip


def test_committed_questions_match_the_facts():
    assert checker.main() == 0


def test_item_errors():
    assert checker.check_item(ITEM, {"a": ROW}) == []
    wrong = {**ITEM, "mustHave": ["hạn 16/01/2027"], "facts": [{**ITEM["facts"][0], "value": 7}]}
    assert len(checker.check_item(wrong, {"a": ROW})) == 2
    assert "id lạ" in checker.check_item({**ITEM, "scholarshipIds": ["b"]}, {"a": ROW})[0]


def test_list_answer_is_recomputed():
    item = {**ITEM, "category": "listQuery", "facts": [], "filter": {"country": "Japan", "degree": "PhD"}}
    assert checker.check_item(item, {"a": ROW}) == []
    assert checker.check_item(item, {"a": ROW, "b": ROW})


def test_same_scholarship_or_question_in_both_sets_is_an_error():
    errors = checker.check_sets([ITEM, {**ITEM, "id": "v001", "split": "dev"}], old=[])
    assert any("cả hai bộ" in error for error in errors)
    assert any("gần trùng" in error for error in errors)


def test_verdicts_mark_and_drop():
    items = [{"id": "a"}, {"id": "b"}, {"id": "c"}, {"id": "d"}]
    verdicts = {"a": {"verdict": "Đúng"}, "b": {"verdict": "Bỏ câu này"}, "c": {"verdict": "Cần sửa"}}
    kept = reviewer.apply_verdicts(items, verdicts)
    assert [(item["id"], item["reviewed"]) for item in kept] == [("a", True), ("c", False), ("d", False)]
    with pytest.raises(SystemExit):
        reviewer.apply_verdicts(items, {"a": {"verdict": "Ừ"}})


def test_page_escapes_markup(tmp_path, monkeypatch):
    row = {**ROW, "fullId": "a", "title": "</script><b>x", "public_url": None, "source_url": "https://a.vn"}
    (tmp_path / "v2Facts.json").write_text(json.dumps({"scholarships": [row]}), encoding="utf-8")
    for name in reviewer.SPLITS.values():
        (tmp_path / name).write_text(json.dumps(ITEM) + "\n", encoding="utf-8")
    monkeypatch.setattr(reviewer, "HERE", tmp_path)
    reviewer.write_page(tmp_path / "page.html")
    page = (tmp_path / "page.html").read_text(encoding="utf-8")
    assert "</script><b>x" not in page and "\\u003c/script>" in page


@pytest.mark.parametrize(
    ("answer", "key"),
    [
        ("Hạn nộp là 01/02/2027【1】.", "leftover"),
        ("| Tên | Hạn |\n|---|---|", "brokenTable"),
        ("Radboud Scholarship | Hà Lan | 31/01/2027", "brokenTable"),
        ("Tên | Hạn\n--- | ---\nRadboud Scholarship | 31/01/2027", "brokenTable"),
        ("The deadline for this scholarship is 1 February 2027, apply through the portal.", "englishAnswer"),
        ("Yes, you can still apply before the deadline.", "englishAnswer"),
        ("The Simmons Kotzen scholarship requires a minimum GPA of 3.3 out of 4.0 [1].", "englishAnswer"),
        ("Đại học Quốc gia Hà Nội is still open, you should apply soon.", "englishAnswer"),
        ("Dựa trên thông tin được cung cấp, hạn nộp là 01/02/2027.", "hedgeOpening"),
    ],
)  # fmt: skip
def test_style_problems(answer, key):
    for question in ("hạn nộp khi nào", "han nop khi nao", "deadline hb Seattle University 2027"):
        assert style.check(answer, question)[key]


def test_clean_answers_pass():
    question = "han nop khi nao"
    for answer in (
        "Hạn nộp là 01/02/2027 [1].",
        "Erasmus Mundus Global Markets and Local Creativities: hạn nộp 01/02/2027, bạn xem trang chính thức.",
        # Câu thật của lượt devV2FixA, cách đếm cũ coi là tiếng Anh
        "Điểm trung bình tối thiểu 75/100 mới đủ điều kiện nộp hồ sơ. [1]",
        "- Lund University Scholarships 2027 | Sweden: hạn nộp 15/01/2027 [1].",
        "IELTS 6.5 [1].",
        "Xem https://www.gatescambridge.org/apply/how-to-apply/",
    ):
        assert not any(style.check(answer, question).values())
    english = "The minimum GPA is 3.3 out of 4.0 [1]."
    assert not style.check(english, "What is the minimum GPA for Simmons Kotzen?")["englishAnswer"]


def test_a_list_of_english_titles_is_still_a_vietnamese_answer():
    facts = json.loads(Path("eval/v2Facts.json").read_text(encoding="utf-8"))
    titles = [row["title"] for row in facts["scholarships"]]
    for start in range(0, len(titles), 12):
        lines = [f"- {title} [1]" for title in titles[start : start + 12]]
        answer = "\n".join(["Các học bổng phù hợp:", *lines])
        assert not style.check(answer, "hb nao con mo")["englishAnswer"]


def test_style_report_counts_answers_not_marks(monkeypatch, tmp_path):
    table = "| Tên | Hạn |\n|---|---|\n| Radboud | 31/01/2027 |"
    (tmp_path / "results/thu").mkdir(parents=True)
    turn = json.dumps({"id": "a", "answer": table, "error": None}, ensure_ascii=False)
    (tmp_path / "results/thu/generate.jsonl").write_text(turn, encoding="utf-8")
    (tmp_path / "gold.jsonl").write_text('{"id": "a", "question": "hạn nộp"}', encoding="utf-8")
    monkeypatch.setattr(style, "HERE", tmp_path)

    assert style.main("thu", tmp_path / "gold.jsonl") == 1
    report = json.loads((tmp_path / "results/style-thu.json").read_text(encoding="utf-8"))
    assert (report["counts"]["brokenTable"], report["failed"]) == (1, ["brokenTable"])


def test_questions_still_match_the_lock(monkeypatch):
    lock = load("lockQuestions")
    assert lock.differences() == []

    items = lock.read_items()
    first, second, *rest = items["test"]
    changed = [
        {**first, "question": "câu khác"},
        {**second, "mustHave": ["ý khác"], "reviewed": False},
        *rest,
    ]
    monkeypatch.setattr(lock, "read_items", lambda: {**items, "test": changed})
    assert lock.differences() == ["t001: đổi câu hỏi", "t002: đổi đáp án", "t002: chưa duyệt"]


def test_new_answer_needs_a_reason(monkeypatch, tmp_path):
    lock = load("lockQuestions")
    copy, reasons = tmp_path / "lock.json", tmp_path / "reasons.json"
    before = json.loads(lock.LOCK.read_text(encoding="utf-8"))
    before.pop("finalRun", None)
    copy.write_text(json.dumps(before), encoding="utf-8")
    items = lock.read_items()
    first, *rest = items["test"]
    changed = {**items, "test": [{**first, "answer": "hạn mới"}, *rest]}
    monkeypatch.setattr(lock, "LOCK", copy)
    monkeypatch.setattr(lock, "read_items", lambda: changed)

    reasons.write_text("{}", encoding="utf-8")
    with pytest.raises(SystemExit, match="t001"):
        lock.accept_answers(reasons)
    reasons.write_text('{"t001": "trang chính thức đổi hạn"}', encoding="utf-8")
    lock.accept_answers(reasons)
    assert lock.differences() == []
    done = json.loads(copy.read_text(encoding="utf-8"))
    assert done["answerChanges"]["t001"] == "trang chính thức đổi hạn"


def test_lock_names_the_judge_in_the_code():
    """Đổi cách giám khảo đọc mà không đổi prompt thì mã băm không đổi: chỉ số phiên bản cho biết."""
    lock = load("lockQuestions")
    locked = json.loads(lock.LOCK.read_text(encoding="utf-8"))
    judge = {
        "judge": lock.JUDGE_MODEL,
        "judgeVersion": lock.JUDGE_VERSION,
        "judgePromptHash": lock.digest(lock.JUDGE_SYSTEM_PROMPT),
    }
    assert {key: locked["config"][key] for key in judge} == judge
    assert {tuple(entry) for entry in locked["amendments"]} == {("at", "before", "metric", "change", "why")}


def test_final_lock_copies_the_last_dev_run(monkeypatch, tmp_path):
    lock = load("lockQuestions")
    first = json.loads(lock.LOCK.read_text(encoding="utf-8"))
    first = {key: value for key, value in first.items() if key != "finalRun"}
    judge = {key: first["config"][key] for key in ("judge", "judgeVersion", "judgePromptHash")}
    copy, versions = tmp_path / "lock.json", tmp_path / "versions.json"
    copy.write_text(json.dumps({**first, "config": judge}), encoding="utf-8")
    versions.write_text(json.dumps({"v2": {"chunks": 738}}), encoding="utf-8")
    run = tmp_path / "results/devX"
    run.mkdir(parents=True)
    config = {
        **judge,
        "dataVersion": "v1",
        "commit": "x",
        "split": "dev",
        "goldsetHash": "dev",
        "promptHash": "p",
    }
    monkeypatch.setattr(lock, "LOCK", copy)
    monkeypatch.setattr(lock, "HERE", tmp_path)

    (run / "config.json").write_text(json.dumps(config), encoding="utf-8")
    with pytest.raises(SystemExit, match="v1"):
        lock.write_final("devX", versions)

    (run / "config.json").write_text(json.dumps({**config, "dataVersion": "v2"}), encoding="utf-8")
    lock.write_final("devX", versions)
    done = json.loads(copy.read_text(encoding="utf-8"))
    assert done["config"]["promptHash"] == "p" and done["data"] == {"chunks": 738}
    assert done["config"]["goldsetHash"] == first["sets"]["test"]["goldsetHash"]
    assert "commit" not in done["config"] and "split" not in done["config"]
    with pytest.raises(SystemExit, match="không khóa đè"):
        lock.write_final("devX", versions)


def test_style_check_needs_an_explicit_goldset(capsys):
    with pytest.raises(SystemExit):
        style.parse_args(["devV2FixB"])
    assert "--goldset" in capsys.readouterr().err
    args = style.parse_args(["devV2FixB", "--goldset", "eval/devV2.jsonl"])
    assert args.goldset == Path("eval/devV2.jsonl")
