"""Mốc so sánh theo luật: chat cũ của backend (regex + truy vấn DB) trên cùng goldset, cùng dữ liệu.

Ghi ra đúng các file giai đoạn của `eval` để score.py và giám khảo chấm hai hệ thống bằng cùng một code.
"""

import json
import os
import subprocess
from collections.abc import Callable
from datetime import date
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from chatbot.evaluation.store import RunStore
from chatbot.retrieval.sql_docs import to_doc
from chatbot.retrieval.sql_queries import by_ids_query

SCRIPT = Path(__file__).resolve().parents[2] / "eval" / "ruleChat.mjs"
BACKEND = Path(__file__).resolve().parents[3] / "ScholarGo-api"
ROWS_SQL = (
    "SELECT id::text AS id, title, slug, provider, country, degree, amount, currency, deadline, min_gpa, "
    "min_ielts, application_url, is_active FROM scholarships ORDER BY id"
)


def plain_row(row: dict) -> dict:
    numbers = {
        key: None if row[key] is None else float(row[key]) for key in ("amount", "min_gpa", "min_ielts")
    }
    # Cột timestamp không múi giờ → chuỗi như PostgREST trả về
    return {**row, **numbers, "deadline": row["deadline"].isoformat() if row["deadline"] else None}


def run_rule_chat(rows: list[dict], items: list[dict], as_of: str) -> list[dict]:
    asked = [{key: item[key] for key in ("id", "question", "history")} for item in items]
    # Giờ VN để ngày in ra giống người dùng thấy; không truyền biến môi trường thật (.env) sang Node
    env = {"PATH": os.environ["PATH"], "TZ": "Asia/Ho_Chi_Minh"}
    result = subprocess.run(
        ["node", "--import", "./register.js", "--import", "./tests/setupEnv.js", str(SCRIPT)],
        cwd=BACKEND, env=env, input=json.dumps({"rows": rows, "items": asked, "asOf": as_of}),
        capture_output=True, text=True, check=True,
    )  # fmt: skip
    return json.loads(result.stdout)


def write_rule_run(items: list[dict], store: RunStore, connect: Callable[[], psycopg.Connection]) -> None:
    as_of = items[0]["asOf"]
    with connect() as connection, connection.cursor(row_factory=dict_row) as cursor:
        rows = [plain_row(row) for row in cursor.execute(ROWS_SQL).fetchall()]
        for turn in run_rule_chat(rows, items, as_of):
            today = date.fromisoformat(as_of)
            query = by_ids_query(turn["ids"], today)
            docs = [to_doc(row, today) for row in cursor.execute(*query).fetchall()]
            write_turn(store, turn, [doc.model_dump() for doc in docs])


def write_turn(store: RunStore, turn: dict, docs: list[dict]) -> None:
    # Chat luật không phân loại ý định. "outOfScope" ở đây chỉ nghĩa là "trả câu hướng dẫn cố định"
    guide = turn["kind"] == "guide"
    understanding = {
        "rewrittenVi": "",
        "queryEn": "",
        "intent": "outOfScope" if guide else "sql",
        "filters": {},
    }
    base = {"id": turn["id"], "rateLimited": 0, "tokens": [0, 0]}
    store.append("understand", {**base, "understanding": understanding, "fallback": False, "ms": 0.0})
    store.append(
        "retrieve", {"id": turn["id"], "sqlDocs": docs, "candidates": [], "sqlMs": 0.0, "ragMs": 0.0}
    )
    answer = {
        "answer": turn["answer"],
        "canned": guide,
        "error": None,
        "ttftMs": turn["ms"],
        "ms": turn["ms"],
    }
    store.append("generate", {**base, **answer})
