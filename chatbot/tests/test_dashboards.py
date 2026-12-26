"""grafana/dash*.py: JSON trong repo là bản dựng từ code, câu SQL nào cũng chạy được trên Postgres thật."""

import json
import re
import sys
from pathlib import Path

GRAFANA = Path(__file__).resolve().parents[1] / "grafana"
sys.path.insert(0, str(GRAFANA))

import buildDashboards  # noqa: E402

RENDERED = buildDashboards.rendered()
BOARDS = [json.loads(text) for text in RENDERED.values()]
TIME_FILTER = re.compile(r"\$__timeFilter\((\w+)\)")


def as_postgres(sql: str, board: dict) -> str:
    """Thay macro và biến của Grafana bằng giá trị mặc định; ô nhiều lựa chọn lấy nhánh "All"."""
    sql = TIME_FILTER.sub(r"\1 BETWEEN '2026-12-01' AND '2027-01-01'", sql)
    for variable in board["templating"]["list"]:
        value = variable.get("allValue") or variable["current"]["value"]
        sql = re.sub(rf"\$\{{?{variable['name']}\}}?(?!\w)", value, sql)
    return sql


def queries(board: dict) -> list[tuple[str, str]]:
    found = [(variable["name"], variable["query"]) for variable in board["templating"]["list"]]
    found += [
        (item["title"], target["rawSql"]) for item in board["panels"] for target in item.get("targets", [])
    ]
    return found


def overlap(first: dict, second: dict) -> bool:
    a, b = first["gridPos"], second["gridPos"]
    return (
        a["x"] < b["x"] + b["w"]
        and b["x"] < a["x"] + a["w"]
        and a["y"] < b["y"] + b["h"]
        and b["y"] < a["y"] + a["h"]
    )


def test_json_files_are_built_from_the_code():
    # Lệch: ai đó sửa tay file JSON, hoặc sửa dash*.py mà quên chạy grafana/buildDashboards.py
    for name, text in RENDERED.items():
        assert (buildDashboards.FOLDER / name).read_text(encoding="utf-8") == text, name


def test_dashboards_have_their_own_uid_and_title():
    assert len({board["uid"] for board in BOARDS}) == len({board["title"] for board in BOARDS}) == len(BOARDS)
    existing = json.loads((buildDashboards.FOLDER / "chatbot.json").read_text(encoding="utf-8"))
    assert existing["uid"] not in {board["uid"] for board in BOARDS}


def test_panels_fit_the_grid_without_overlap():
    for board in BOARDS:
        panels = board["panels"]
        assert [item["id"] for item in panels] == list(range(1, len(panels) + 1))
        assert all(item["gridPos"]["x"] + item["gridPos"]["w"] <= 24 for item in panels)
        clashes = [
            (a["title"], b["title"]) for i, a in enumerate(panels) for b in panels[i + 1 :] if overlap(a, b)
        ]
        assert not clashes, board["title"]


def test_every_number_panel_says_where_its_numbers_come_from():
    for board in BOARDS:
        silent = [
            item["title"] for item in board["panels"] if item.get("targets") and not item["description"]
        ]
        assert not silent, board["title"]


def test_no_panel_reads_question_text_or_user_data():
    # grafana_reader chỉ được SELECT sáu bảng này (migration 003, 005, 011)
    allowed = {"turn_metrics", "index_runs", "eval_runs", "eval_turns", "eval_scores", "eval_gates"}
    for board in BOARDS:
        for title, sql in queries(board):
            tables = set(re.findall(r"\b(?:FROM|JOIN)\s+([a-z_]+)\b(?!\s*\()", sql))
            assert tables <= allowed, f"{board['title']} / {title}: {sorted(tables - allowed)}"


def test_every_query_runs_on_postgres(pg_connect):
    with pg_connect() as connection:
        for board in BOARDS:
            for title, sql in queries(board):
                try:
                    connection.execute(as_postgres(sql, board)).fetchall()
                except Exception as error:
                    raise AssertionError(f"{board['title']} / {title}: {error}") from error
