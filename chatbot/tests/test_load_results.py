"""eval/loadResults.py: số nạp vào Postgres cho Grafana khớp file kết quả đã công bố, không có chữ câu hỏi."""

import json
import sys
from pathlib import Path

import pytest

EVAL = Path(__file__).resolve().parents[1] / "eval"
sys.path.insert(0, str(EVAL))

import loadResults  # noqa: E402

RESULTS = EVAL / "results"
UNDERSTAND = {"tokens": [1200, 500]}


@pytest.fixture(scope="module")
def tables():
    return loadResults.collect(RESULTS)


def columns(table: str) -> list[str]:
    return loadResults.COLUMNS[table].split(", ")


def rows_of(tables: dict, table: str, run: str) -> list[dict]:
    return [dict(zip(columns(table), row, strict=True)) for row in tables[table] if row[0] == run]


def test_owner_grades_land_on_the_right_answers(tables):
    official = json.loads((RESULTS / "human-testV2Final.json").read_text(encoding="utf-8"))
    chatbot = {row["question_id"]: row for row in rows_of(tables, "eval_turns", "testV2Final")}
    rules = {row["question_id"]: row for row in rows_of(tables, "eval_turns", "testV2Rule")}
    graded = {key: row for key, row in rules.items() if row["human_right"] is not None}
    assert sum(row["human_right"] for row in chatbot.values()) == official["right"]["right"] == 139
    assert sorted(key for key, row in chatbot.items() if not row["human_right"]) == official["wrong"]
    assert len(graded) == official["againstRules"]["n"] == 50
    better = sum(chatbot[key]["human_right"] and not row["human_right"] for key, row in graded.items())
    worse = sum(row["human_right"] and not chatbot[key]["human_right"] for key, row in graded.items())
    assert (better, worse) == (official["againstRules"]["better"], official["againstRules"]["worse"])


def test_scores_are_copied_from_summary(tables):
    summary = json.loads((RESULTS / "testV2Final/summary.json").read_text(encoding="utf-8"))
    scores = {(row["metric"], row["scope"]): row for row in rows_of(tables, "eval_scores", "testV2Final")}
    assert scores["hit5", "all"]["value"] == summary["retrieval"]["none"]["all"]["hit5"]
    assert scores["firstTokenP95", "rag"]["value"] == summary["latency"]["parts"]["firstToken:rag"]["p95"]
    assert scores["usd", "judge"]["value"] == summary["cost"]["stages"]["judge"]["usd"]
    assert (scores["handled", "all"]["value"], scores["handled", "all"]["n"]) == (21 / 28, 28)


def test_gates_keep_failed_ones(tables):
    gates = {row["gate"]: row for row in rows_of(tables, "eval_gates", "testV2Final")}
    assert [row["position"] for row in gates.values()] == list(range(1, 9))
    assert sorted(gate for gate, row in gates.items() if not row["passed"]) == ["handled", "humanStyle"]
    assert gates["humanRight"]["sample"] == "139/150" and gates["humanRight"]["baseline_value"] == 9 / 50
    assert gates["wrongRefusal"]["threshold"] == "≤ 10%" and gates["errors"]["threshold"] == "≤ 0"


def test_rule_chat_has_no_model_cost(tables):
    rules = rows_of(tables, "eval_turns", "testV2Rule")
    assert len(rules) == 150
    assert all(row["tokens_in"] is None and row["cost_usd"] is None for row in rules)
    assert all(row["understand_ms"] is None for row in rules)
    # Không câu nào qua model: hoặc câu mẫu, hoặc code lọc dữ liệu (kể cả câu đầu tiên mất 68 ms)
    assert all(row["canned"] != row["code_written"] for row in rules)


def test_no_question_or_answer_text_is_loaded(tables):
    # Mã câu, tên loại, tên lỗi đều ngắn; một câu hỏi hay câu trả lời lọt vào sẽ dài hơn hẳn
    for table in ("eval_runs", "eval_turns", "eval_scores"):
        texts = [value for row in tables[table] for value in row if isinstance(value, str)]
        assert max(len(text) for text in texts) <= 40, table
    notes = json.loads((RESULTS / "human-testV2Final.json").read_text(encoding="utf-8"))["notes"]
    loaded = {value for rows in tables.values() for row in rows for value in row if isinstance(value, str)}
    assert not loaded & {note for note in notes.values() if note.strip()}


@pytest.mark.parametrize(
    ("turn", "expected"),
    [
        ({"canned": False, "error": None, "tokens": [2700, 260], "ms": 812.4}, [3900, 760]),
        # Câu mẫu không gọi model viết câu trả lời: chỉ có token của bước hiểu câu hỏi
        ({"canned": True, "error": None, "tokens": [0, 0], "ms": 0.0}, [1200, 500]),
        # Câu danh sách do code dựng trong vài mili giây: cũng chỉ có token của bước hiểu câu hỏi
        ({"canned": False, "error": None, "tokens": [0, 0], "ms": 1.3}, [1200, 500]),
        # Có gọi model nhưng API không trả số token: không biết tổng, không ghi thiếu thành ít
        ({"canned": False, "error": None, "tokens": [0, 0], "ms": 812.4}, None),
        # Lượt chỉ đo truy xuất, chưa viết câu trả lời
        ({}, [1200, 500]),
    ],
)
def test_turn_tokens(turn, expected):
    assert loadResults.turn_tokens(UNDERSTAND, turn) == expected


def test_list_answers_written_by_code_are_told_apart_from_model_answers(tables):
    turns = rows_of(tables, "eval_turns", "testV2Final")
    by_code = [row for row in turns if row["code_written"]]
    # summary.json đếm 11 câu này là "noTokens" của bước viết: đều là câu danh sách, không phải thiếu số
    assert len(by_code) == 11 and {row["kind"] for row in by_code} == {"listQuery"}
    assert all(row["tokens_in"] and row["generate_ms"] < loadResults.CODE_WRITTEN_MAX_MS for row in by_code)
    assert not any(row["canned"] for row in by_code) and all(row["tokens_in"] for row in turns)


def test_rerank_is_left_out_when_the_run_did_not_use_it(tables):
    # devBaseNone chạy RERANK=none nhưng thư mục còn rerank.jsonl: số chính thức không cộng khâu đó
    assert all(row["rerank_ms"] is None for row in rows_of(tables, "eval_turns", "devBaseNone"))
    assert any(row["rerank_ms"] for row in rows_of(tables, "eval_turns", "devNameBge"))


def test_load_twice_gives_the_same_rows(pg_connect, tables):
    with pg_connect() as connection:
        loadResults.load(connection, tables)
        loadResults.load(connection, tables)
        counts = {
            table: connection.execute(f"SELECT count(*) FROM {table}").fetchone()[0] for table in tables
        }
        paired = connection.execute(
            "SELECT count(*) FILTER (WHERE a.human_right AND NOT b.human_right), count(*) "
            "FROM eval_turns a JOIN eval_turns b USING (question_id) "
            "WHERE a.run = 'testV2Final' AND b.run = 'testV2Rule' AND b.human_right IS NOT NULL"
        ).fetchone()
    assert counts == {table: len(rows) for table, rows in tables.items()}
    assert paired == (39, 50)
