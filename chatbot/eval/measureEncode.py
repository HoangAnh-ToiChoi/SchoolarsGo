"""Đo embed + truy xuất khi chỉ bge-m3 nằm trong tiến trình (như RERANK=none). Không gọi Groq.

    CHATBOT_MODE=live uv run --env-file .env python eval/measureEncode.py

Câu dev, mỗi lượt encode 2–3 câu (câu gốc, câu viết lại, câu tiếng Anh) như lúc chat thật nếu lượt eval dev đã
có câu viết lại. Đo ba kiểu: liên tiếp, cách nhau IDLE_S giây, và sau khi để yên LONG_IDLE_S giây, vì lúc rảnh
macOS có thể đẩy model ra swap. Ghi eval/results/encodeLatency.json.
"""

import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chatbot import factory  # noqa: E402
from chatbot.config.settings import get_settings  # noqa: E402
from chatbot.evaluation.metrics import percentile  # noqa: E402
from chatbot.evaluation.store import read_jsonl  # noqa: E402
from chatbot.retrieval.rag_live import payload_filters, queries_of, search_chunks  # noqa: E402
from chatbot.schemas.chat import Understanding  # noqa: E402
from chatbot.spike.probes import footprint_mb  # noqa: E402

HERE = Path(__file__).resolve().parent
SPACED, IDLE_S = 30, 40
LONG, LONG_IDLE_S = 3, 300


def swap_state() -> dict:
    pages = subprocess.run(["vm_stat"], capture_output=True, text=True, check=True).stdout
    usage = subprocess.run(
        ["sysctl", "-n", "vm.swapusage"], capture_output=True, text=True, check=True
    ).stdout
    return {
        "swapUsedMb": float(re.search(r"used = ([\d.]+)M", usage).group(1)),
        "swapins": int(re.search(r"Swapins:\s+(\d+)", pages).group(1)),
        "swapouts": int(re.search(r"Swapouts:\s+(\d+)", pages).group(1)),
    }


def turns() -> list[tuple[list[str], dict]]:
    understood = {
        row["id"]: row["understanding"] for row in read_jsonl(HERE / "results/dev/understand.jsonl")
    }
    found = []
    for item in read_jsonl(HERE / "goldset.jsonl"):
        if item["split"] != "dev":
            continue
        raw = {"rewrittenVi": item["question"], "queryEn": item["question"], "intent": "rag"}
        understanding = Understanding(**understood.get(item["id"], raw))
        found.append((queries_of(item["question"], understanding), payload_filters(understanding.filters)))
    # Câu có đủ 3 câu truy (gần lúc chat thật nhất) đo trước
    return sorted(found, key=lambda turn: len(turn[0]), reverse=True)


def main() -> None:
    settings = get_settings()
    encoder, qdrant, plan = factory.make_encoder(settings), factory.make_qdrant(settings), turns()
    encoder.encode(["khởi động"])
    rows = []

    def measure(mode: str, index: int) -> None:
        queries, filters = plan[index % len(plan)]
        before, start = swap_state(), time.perf_counter()
        search_chunks(encoder, qdrant, queries, filters)
        ms, after = round((time.perf_counter() - start) * 1000, 1), swap_state()
        moved = {key: after[key] - before[key] for key in ("swapins", "swapouts")}
        rows.append(
            {"mode": mode, "queries": len(queries), "ms": ms, "swapUsedMb": after["swapUsedMb"], **moved}
        )
        print(f"{datetime.now():%H:%M:%S} {rows[-1]}", flush=True)

    for index in range(len(plan)):
        measure("burst", index)
    for mode, count, idle in (("spaced", SPACED, IDLE_S), ("longIdle", LONG, LONG_IDLE_S)):
        for index in range(count):
            time.sleep(idle)
            measure(mode, index)
    summary = {}
    for mode in ("burst", "spaced", "longIdle"):
        values = [row["ms"] for row in rows if row["mode"] == mode]
        summary[mode] = {"n": len(values), "p50": percentile(values, 0.5), "p95": percentile(values, 0.95)}
    report = {
        "finished": f"{datetime.now():%Y-%m-%d %H:%M}",
        "encoder": encoder.name,
        "processMb": footprint_mb(os.getpid()),
        "summary": summary,
        "rows": rows,
    }
    text = json.dumps(report, ensure_ascii=False, indent=1) + "\n"
    (HERE / "results/encodeLatency.json").write_text(text, encoding="utf-8")
    print("XONG", json.dumps(summary))


if __name__ == "__main__":
    main()
