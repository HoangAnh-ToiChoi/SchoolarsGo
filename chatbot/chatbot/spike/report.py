"""Gộp số đo spike: tóm tắt từng model, cổng đạt, in bảng, ghi JSON + CSV từng lượt vào .data/."""

import csv
import json
import math
from dataclasses import asdict
from pathlib import Path

from chatbot.spike.gate import evaluate, passed, time_for_300_tokens, turn_summary
from chatbot.spike.memory import memory_summary, phase_rows
from chatbot.spike.probes import PRESSURE_NAMES
from chatbot.spike.run import ModelRun
from chatbot.spike.stats import summarize

TURN_COLUMNS = (
    "model",
    "round",
    "question",
    "encodeS",
    "searchS",
    "docs",
    "e2eTtftS",
    "ttftS",
    "totalS",
    "pieces",
    "wallTps",
    "promptTokens",
    "outputTokens",
    "prefillS",
    "loadS",
    "serverTps",
)


def model_report(run: ModelRun, rows: list[dict]) -> dict:
    summary = turn_summary(run.turns)
    memory = memory_summary(phase_rows(rows, run.model), run.swapStartMb)
    checks = evaluate(summary, memory, len(run.errors))
    slow = summarize([pair["slowE2eTtftS"] for pair in run.parallel])
    return {
        "model": run.model,
        "info": run.info,
        "summary": summary,
        "timeFor300TokensS": time_for_300_tokens(summary),
        "warmupLoadS": [turn.generation.loadS for turn in run.warmup[:1]],
        "memory": memory,
        "parallel": {
            "pairs": run.parallel,
            "slowE2eTtftS": slow,
            "queuedPairs": sum(pair["queued"] for pair in run.parallel),
        },
        "checks": [asdict(check) for check in checks],
        "passed": passed(checks),
        "errors": run.errors,
        "sampleAnswers": [turn.generation.text for turn in run.turns[:3]],
    }


def build_report(runs: list[ModelRun], rows: list[dict], meta: dict) -> dict:
    return {**meta, "models": [model_report(run, rows) for run in runs]}


def write_turns_csv(runs: list[ModelRun], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=TURN_COLUMNS, extrasaction="ignore")
        writer.writeheader()
        for run in runs:
            writer.writerows(turn.row() for turn in run.turns)


def write_json(report: dict, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report, ensure_ascii=False, indent=2, default=str), encoding="utf-8")


def _fmt(value, digits: int = 2) -> str:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return "—"
    return f"{value:.{digits}f}" if isinstance(value, float) else str(value)


def format_table(report: dict) -> str:
    lines = []
    for model in report["models"]:
        s, m = model["summary"], model["memory"]
        lines.append(f"\n== {model['model']} ({'ĐẠT' if model['passed'] else 'KHÔNG ĐẠT'})")
        lines.append(f"{'bước':<22}{'p50':>9}{'p95':>9}{'max':>9}")
        for key in (
            "encodeS",
            "searchS",
            "prefillS",
            "ttftS",
            "e2eTtftS",
            "totalS",
            "serverTps",
            "wallTps",
            "promptTokens",
            "outputTokens",
        ):
            lines.append(f"{key:<22}{_fmt(s[key]['p50']):>9}{_fmt(s[key]['p95']):>9}{_fmt(s[key]['max']):>9}")
        lines.append(f"300 token (quy đổi): {_fmt(model['timeFor300TokensS'])} s")
        pressure = PRESSURE_NAMES.get(m["pressureMax"], m["pressureMax"])
        lines.append(
            f"RAM đỉnh MB: python {_fmt(m['pythonPeakMb'], 0)} · ollama {_fmt(m['ollamaPeakMb'], 0)}"
            f" · docker {_fmt(m['dockerPeakMb'], 0)} · swap +{_fmt(m['swapGrowthMb'], 0)}"
            f" · pressure {pressure}"
        )
        parallel = model["parallel"]
        lines.append(
            f"Song song: yêu cầu chậm tới chữ đầu p50 {_fmt(parallel['slowE2eTtftS']['p50'])} s,"
            f" xếp hàng {parallel['queuedPairs']}/{len(parallel['pairs'])} cặp"
        )
        for check in model["checks"]:
            lines.append(
                f"  [{'x' if check['passed'] else ' '}] {check['name']}: {_fmt(check['value'])}"
                f" ({check['limit']})"
            )
    return "\n".join(lines)
