"""Nạp kết quả các lượt đo trong eval/results vào Postgres local cho Grafana (migration 011). Không gọi LLM.

    uv run --env-file .env python eval/loadResults.py
    uv run --env-file .env python eval/loadResults.py --results ~/sgV2/chatbot/eval/results

Mỗi lần chạy xóa bốn bảng eval_* rồi ghi lại trong một giao dịch, nên chạy lại bao nhiêu lần cũng ra một kết
quả. Chỉ ghi mã câu và con số: chữ của câu hỏi, câu trả lời và ghi chú của người chấm không vào Postgres.

retrieve.jsonl không đưa lên GitHub. Thư mục kết quả nào thiếu file đó thì độ trễ tra bảng (sql_ms) và tìm
tài liệu (rag_ms) để trống: muốn có hai số này phải trỏ --results vào thư mục của máy đã chạy lượt đo.
"""

import argparse
import json
import sys
from pathlib import Path
from typing import NamedTuple

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from humanScore import RIGHT, blind_order, is_graded, read_lines  # noqa: E402

from chatbot import factory  # noqa: E402
from chatbot.config.settings import get_settings  # noqa: E402
from chatbot.evaluation.store import RunStore  # noqa: E402
from chatbot.telemetry.pricing import cost_usd  # noqa: E402


class Graded(NamedTuple):
    """Một lần chủ dự án chấm mù bằng humanScore.py. Chấm thêm lượt khác thì thêm một dòng vào GRADED."""

    run: str
    baseline: str
    grades: str
    goldset: str
    lock: str


GRADED = (Graded("testV2Final", "testV2Rule", "chamTestV2-ketQua.json", "testV2.jsonl", "lockTestV2.json"),)
# Gọi model qua mạng không xong nhanh thế này: bước viết dưới ngưỡng và không có token là do code dựng
CODE_WRITTEN_MAX_MS = 50
GATE_LABELS = {
    "hit5": "Tìm đúng tài liệu trong 5 kết quả đầu (hit@5)",
    "correctness": "Độ đúng theo giám khảo AI",
    "faithfulness": "Bám nguồn (faithfulness)",
    "handled": "Xử lý đúng câu không có đáp án",
    "wrongRefusal": "Từ chối nhầm câu có đáp án",
    "errors": "Lượt lỗi",
}
COLUMNS = {
    "eval_runs": (
        "run, system, split, data_version, rerank, commit_hash, model, judge_model, corpus_chunks, "
        "questions, price_date"
    ),
    "eval_turns": (
        "run, question_id, kind, intent, understand_fallback, canned, code_written, error, rate_limited, "
        "understand_ms, sql_ms, rag_ms, rerank_ms, first_token_ms, generate_ms, tokens_in, tokens_out, "
        "cost_usd, correctness, faithfulness, refused, expect_refusal, human_right, human_style"
    ),
    "eval_scores": "run, metric, scope, value, n",
    "eval_gates": (
        "run, position, gate, label, value, unit, sample, threshold, passed, baseline_value, baseline_sample"
    ),
}


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def human_marks(results: Path) -> dict[tuple[str, str], tuple[bool, int]]:
    """{(lượt, mã câu): (đúng, điểm văn phong)}. Mã c001… của trang chấm đổi lại bằng seed lúc tạo trang."""
    marks: dict[tuple[str, str], tuple[bool, int]] = {}
    for graded in GRADED:
        if not (results / graded.grades).exists():
            continue
        order = blind_order(read_lines(HERE / graded.goldset), graded.run, graded.baseline)
        rows = [row for row in read_json(results / graded.grades) if row["id"] in order and is_graded(row)]
        marks |= {order[row["id"]]: (row["verdict"] == RIGHT, row["style"]) for row in rows}
        # Bộ câu đổi sau khi chấm thì thứ tự trộn đổi theo và điểm gắn nhầm câu: dừng, không nạp số sai
        official = read_json(results / f"human-{graded.run}.json")
        right = [sum(mark[0] for (run, _), mark in marks.items() if run == name) for name in graded[:2]]
        if right != [official["right"]["right"], official["againstRules"]["baselineRight"]]:
            raise SystemExit(f"Điểm chấm tay của {graded.run} không khớp human-{graded.run}.json: {right}")
    return marks


def ran(value: float | None) -> float | None:
    """0.0 trong file kết quả là bước không chạy ở câu đó (câu mẫu, chat theo luật): để trống, không ghi 0."""
    return value or None


def is_code_written(turn: dict, system: str) -> bool | None:
    """Câu trả lời do code dựng, không gọi model viết. Câu mẫu đã có cột canned; None khi chưa chạy bước viết.

    Chat theo luật: mọi câu không phải câu mẫu. Chatbot: câu danh sách (llm/answer.py); file kết quả không
    ghi riêng điều này, nên nhận ra bằng hai dấu hiệu cùng lúc: bước viết không ghi token nào và xong dưới
    CODE_WRITTEN_MAX_MS.
    """
    if not turn:
        return None
    if turn["canned"] or turn["error"]:
        return False
    return system == "rule" or (not any(turn["tokens"]) and turn["ms"] < CODE_WRITTEN_MAX_MS)


def turn_tokens(understand: dict, turn: dict, system: str = "rag") -> list[int] | None:
    """Token hiểu câu hỏi + viết câu trả lời. None khi một bước có gọi model mà API không trả số token."""
    wrote_by_model = not (turn.get("canned", True) or is_code_written(turn, system))
    called = [understand["tokens"], *([turn["tokens"]] if wrote_by_model else [])]
    if not all(any(tokens) for tokens in called):
        return None
    return [sum(tokens[side] for tokens in called) for side in (0, 1)]


def system_of(config: dict) -> str:
    # Lượt đo đầu tiên chưa ghi `system`: khi đó chỉ có chatbot, chưa có bản chat theo luật
    return config.get("system") or "rag"


def run_row(name: str, config: dict, summary: dict) -> tuple:
    return (
        name,
        system_of(config),
        config["split"],
        config.get("dataVersion"),
        config["variant"],
        config["commit"],
        config["llm"],
        config.get("judge"),
        config.get("corpusChunks"),
        summary["progress"]["understand"][1],
        (summary.get("cost") or {}).get("priceDate"),
    )


def turn_rows(name: str, store: RunStore, config: dict, summary: dict, marks: dict) -> list[tuple]:
    generated, retrieved, reranked = (store.rows(stage) for stage in ("generate", "retrieve", "rerank"))
    scored = {row["id"]: row for row in summary.get("answerRows") or []}
    system = system_of(config)
    rows = []
    for key, understand in store.rows("understand").items():
        turn, found, score = generated.get(key, {}), retrieved.get(key, {}), scored.get(key, {})
        tokens = turn_tokens(understand, turn, system)
        # Lượt RERANK=none còn file rerank.jsonl thì số chính thức cũng không tính khâu đó (score.py)
        rerank_ms = None if config["variant"] == "none" else ran(reranked.get(key, {}).get("ms"))
        rows.append(
            (
                name,
                key,
                score.get("kind"),
                understand["understanding"]["intent"],
                understand["fallback"],
                turn.get("canned"),
                is_code_written(turn, system),
                turn.get("error"),
                understand["rateLimited"] + turn.get("rateLimited", 0),
                ran(understand["ms"]),
                ran(found.get("sqlMs")),
                ran(found.get("ragMs")),
                rerank_ms,
                ran(turn.get("ttftMs")),
                ran(turn.get("ms")),
                *(tokens or (None, None)),
                cost_usd(config["llm"], *tokens) if tokens else None,
                score.get("correctness"),
                score.get("faithfulness"),
                score.get("refused"),
                score.get("expectRefusal"),
                *marks.get((name, key), (None, None)),
            )
        )
    return rows


def share(count: int, total: int) -> float | None:
    return count / total if total else None


def score_rows(name: str, config: dict, summary: dict) -> list[tuple]:
    """Chép nguyên số của summary.json: (lượt, thước đo, phạm vi, giá trị, số mẫu)."""
    rows: list[tuple] = []
    retrieval, answers = summary["retrieval"][config["variant"]], summary["answers"]
    for scope, row in [("all", retrieval["all"]), *retrieval["byKind"].items()]:
        rows += [(name, metric, scope, row[metric], row["n"]) for metric in ("hit5", "mrr10", "recall5")]
    for scope, row in [("all", answers["all"]), *answers["byKind"].items()]:
        rows += [
            (name, "correctness", scope, row["correctness"], row["correctnessN"]),
            (name, "faithfulness", scope, row["faithfulness"], row["faithfulnessN"]),
            (name, "errors", scope, row["errors"], row["n"]),
        ]
    # Lượt đo cũ chưa có thước đo "xử lý đúng câu không có đáp án"
    counts = {"handled": "handledAll", "refused": "refusalAll", "wrongRefusal": "wrongRefusal"}
    for metric, key in counts.items():
        if key in answers:
            count = answers[key]["handled" if metric == "handled" else "refused"]
            rows.append((name, metric, "all", share(count, answers[key]["n"]), answers[key]["n"]))
    for part, row in summary["latency"]["parts"].items():
        base, _, branch = part.partition(":")
        rows += [(name, f"{base}{q.upper()}", branch or "all", row[q], row["n"]) for q in ("p50", "p95")]
    cost = summary.get("cost") or {}
    for stage, row in cost.get("stages", {}).items():
        rows += [(name, metric, stage, row[metric], row["n"]) for metric in ("tokensIn", "tokensOut", "usd")]
        rows.append((name, "noTokens", stage, row["noTokens"], row["n"]))
    rows += [(name, metric, "all", cost[metric], None) for metric in ("perAnswerUsd", "totalUsd") if cost]
    return rows


def machine_gates(name: str, check: dict) -> list[tuple]:
    rows = []
    for gate, row in check["thresholds"].items():
        unit = "count" if gate == "errors" else "percent"
        sign, limit = ("≥", row["rule"]["min"]) if "min" in row["rule"] else ("≤", row["rule"]["max"])
        threshold = f"{sign} {limit:g}" if unit == "count" else f"{sign} {limit * 100:g}%"
        baseline = check["baseline"].get(gate, [None, None])
        rows.append((name, gate, GATE_LABELS[gate], row["value"], unit, row["sample"], threshold,
                     row["passed"], *baseline))  # fmt: skip
    return rows


def owner_gates(graded: Graded, human: dict, thresholds: dict) -> list[tuple]:
    """Ba ngưỡng chủ dự án tự chấm. Lời của ngưỡng lấy từ bản khóa đã duyệt, không viết lại ở đây."""
    right, style, against, passed = (human[key] for key in ("right", "style", "againstRules", "gates"))
    both, paired = against["n"], f"{against['n']} câu chấm cả hai bản"
    rule_right = f"{against['baselineRight']}/{paired} (chatbot {against['right']}/{both})"
    lead = f"hơn {against['better']}, thua {against['worse']} trên {paired}, McNemar p = {against['p']:.1e}"
    return [
        (graded.run, "humanRight", "Chủ dự án chấm: câu trả lời đúng", right["right"] / right["n"], "percent",
         f"{right['right']}/{right['n']}", thresholds["right"], passed["right"],
         against["baselineRight"] / both, rule_right),
        (graded.run, "humanStyle", "Chủ dự án chấm: văn phong (thang 5)", style["average"], "score",
         f"{style['below3']}/{right['n']} câu dưới 3 điểm", thresholds["style"], passed["style"],
         style["baselineAverage"], paired),
        (graded.run, "beatsRules", "Hơn chat theo luật trên cùng câu", against["better"] - against["worse"],
         "count", lead, thresholds["beatsRules"], passed["beatsRules"], None, None),
    ]  # fmt: skip


def gate_rows(results: Path, runs: set[str]) -> list[tuple]:
    """Ngưỡng chủ dự án chấm đứng trước ngưỡng máy đo; cột position giữ thứ tự đó trên bảng Grafana."""
    by_run: dict[str, list[tuple]] = {}
    for graded in GRADED:
        path = results / f"human-{graded.run}.json"
        if path.exists() and graded.run in runs:
            thresholds = read_json(HERE / graded.lock)["ownerThresholds"]
            by_run[graded.run] = owner_gates(graded, read_json(path), thresholds)
    for path in sorted(results.glob("check-*.json")):
        name = path.stem.removeprefix("check-")
        if name in runs:
            by_run.setdefault(name, []).extend(machine_gates(name, read_json(path)))
    return [
        (row[0], position, *row[1:]) for rows in by_run.values() for position, row in enumerate(rows, start=1)
    ]


def collect(results: Path) -> dict[str, list[tuple]]:
    """Đọc mọi lượt đo có config.json và summary.json thành các dòng cho bốn bảng eval_*."""
    marks = human_marks(results)
    tables: dict[str, list[tuple]] = {name: [] for name in COLUMNS}
    for folder in sorted(path for path in results.iterdir() if (path / "summary.json").exists()):
        config, summary = read_json(folder / "config.json"), read_json(folder / "summary.json")
        tables["eval_runs"].append(run_row(folder.name, config, summary))
        tables["eval_turns"] += turn_rows(folder.name, RunStore(folder), config, summary, marks)
        tables["eval_scores"] += score_rows(folder.name, config, summary)
    tables["eval_gates"] = gate_rows(results, {row[0] for row in tables["eval_runs"]})
    return tables


def load(connection, tables: dict[str, list[tuple]]) -> None:
    # Ba bảng con xóa theo eval_runs (ON DELETE CASCADE)
    connection.execute("DELETE FROM eval_runs")
    with connection.cursor() as cursor:
        for table, rows in tables.items():
            slots = ", ".join(["%s"] * len(rows[0])) if rows else ""
            cursor.executemany(f"INSERT INTO {table} ({COLUMNS[table]}) VALUES ({slots})", rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="nạp kết quả các lượt đo vào Postgres local cho Grafana")
    parser.add_argument("--results", type=Path, default=HERE / "results", help="thư mục eval/results cần nạp")
    args = parser.parse_args()
    found = collect(args.results.expanduser())
    # Bảng eval_* nằm ở schema chung như turn_metrics, không theo bản dữ liệu v1 / v2
    with factory.connect_postgres(get_settings().model_copy(update={"data_version": ""})) as database:
        load(database, found)
    print("Đã nạp: " + ", ".join(f"{len(rows)} dòng {table}" for table, rows in found.items()))
