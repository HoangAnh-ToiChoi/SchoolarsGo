"""Gom số chi tiết từ kết quả eval của chatbot vào numbers.json cho buildReport.py (không gõ tay số).

    python3 collectNumbers.py ~/sgChatbot/chatbot/eval ~/sgDataEnrichment/chatbot/eval

Phần nào chưa có file kết quả thì để null, báo cáo ghi "Chưa chạy".
"""

import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
KINDS = {
    "single": "Một học bổng", "list": "Danh sách", "followUp": "Nối tiếp", "hybrid": "Lai", "compare": "So sánh",
    "outOfScope": "Ngoài phạm vi", "noData": "Không có dữ liệu", "stale": "Đã hết hạn",
    "missingField": "Thiếu trường được hỏi", "greeting": "Chào hỏi",
}  # fmt: skip


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def read_rows(path: Path) -> dict:
    if not path.exists():
        return {}
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    return {row["id"]: row for row in rows}


def goldset(folder: Path) -> dict:
    items = list(read_rows(folder / "goldset.jsonl").values())
    review = (folder / "goldset.review.md").read_text(encoding="utf-8")
    judged = set(re.findall(r"^\| (g\d+) ", review[review.index("## Phần A") : review.index("## Phần B")], re.M))
    kinds = Counter((item["kind"], item["split"]) for item in items)
    source = Counter(("người" if item["id"] in judged else "script", item["split"]) for item in items)
    return {
        "kinds": [[label, kinds[kind, "dev"], kinds[kind, "test"]] for kind, label in KINDS.items()],
        "source": {who: [source[who, "dev"], source[who, "test"]] for who in ("người", "script")},
        "reviewed": sum(item["reviewed"] for item in items),
        "total": len(items),
    }


def retrieval(folder: Path) -> dict:
    raw = read_json(folder / "results/devRaw/summary.json")["retrieval"]
    rule = read_json(folder / "results/devRule/summary.json")["retrieval"]["none"]
    systems = {"Không reranker": raw["none"], "Reranker 8": raw["bge8"], "Reranker 20": raw["bge"], "Chat cũ": rule}
    table = {}
    for name, data in systems.items():
        groups = {"Tất cả": data["all"], **{KINDS[k]: v for k, v in data["byKind"].items()}}
        table[name] = {group: [row["n"], row["hit5"], row["mrr10"]] for group, row in groups.items()}
    return table


def rank_of(gold: list[str], scholarships: list[str]) -> int | None:
    return next((rank for rank, sid in enumerate(dict.fromkeys(scholarships), start=1) if sid in gold), None)


def misses(folder: Path) -> list[list[str]]:
    """Câu dev trượt hit@5 khi truy bằng câu gốc. Lý do là vị trí đo được, không phải phỏng đoán."""
    items = read_rows(folder / "goldset.jsonl")
    run = folder / "results/devRaw"
    corpus, found, scored = read_json(run / "corpus.json"), read_rows(run / "retrieve.jsonl"), read_rows(run / "rerank.jsonl")
    rows = []
    for item_id, row in found.items():
        item, ids = items[item_id], row["candidates"]
        if not item["scholarshipIds"]:
            continue
        ignore, scores = set(item.get("ignoreIds", [])), scored[item_id]["scores"]
        ranked = {
            "không reranker": ids[:5],
            "reranker 8": [ids[i] for i in sorted(range(min(8, len(ids))), key=lambda i: -scores[i])[:5]],
            "reranker 20": [ids[i] for i in sorted(range(len(ids)), key=lambda i: -scores[i])[:5]],
        }
        owners = {name: [corpus[c]["scholarshipId"] for c in chosen] for name, chosen in ranked.items()}
        missed = [n for n, o in owners.items() if not set(item["scholarshipIds"]) & (set(o) - ignore)]
        if not missed:
            continue
        position = next((i for i, c in enumerate(ids, 1) if corpus[c]["scholarshipId"] in item["scholarshipIds"]), None)
        where = f"đoạn đúng đứng thứ {position}/20 ứng viên" if position else "đoạn đúng không có trong 20 ứng viên"
        if item["kind"] == "followUp":
            where += "; câu nối tiếp không nêu tên học bổng và lượt này không viết lại câu"
        rows.append([item_id, KINDS[item["kind"]], ", ".join(missed), where])
    return rows


def rule_misses(folder: Path) -> list[list]:
    items, run = read_rows(folder / "goldset.jsonl"), folder / "results/devRule"
    understood, found = read_rows(run / "understand.jsonl"), read_rows(run / "retrieve.jsonl")
    groups: dict[str, list[str]] = {}
    for item_id, row in found.items():
        gold, ids = items[item_id]["scholarshipIds"], [doc["scholarshipId"] for doc in row["sqlDocs"]]
        rank = rank_of(gold, ids)
        if not gold or (rank and rank <= 5):
            continue
        if understood[item_id]["understanding"]["intent"] == "outOfScope":
            reason = "Không nhận ra là câu về học bổng, trả câu hướng dẫn cố định"
        elif not ids:
            reason = "Bộ lọc không ra học bổng nào"
        else:
            reason = "Trả danh sách học bổng khác (không tìm theo tên)"
        groups.setdefault(reason, []).append(item_id)
    return [[reason, len(ids), ", ".join(ids)] for reason, ids in groups.items()]


def judge(folder: Path) -> list[list[str]]:
    rows = read_json(folder / "results/judgeCheck.json")["rows"]
    return [
        [row["id"], row["answer"][:90] + ("…" if len(row["answer"]) > 90 else ""), row["correctness"],
         "có" if row["refused"] else "không", "—" if row["faithfulness"] is None else f"{row['faithfulness']:.2f}",
         "khớp" if all(row["checks"].values()) else "lệch"]
        for row in rows
    ]  # fmt: skip


def latency(folder: Path) -> list[list] | None:
    data = read_json(folder / "results/encodeLatency.json")
    if not data:
        return None
    table = []
    for mode, label in (("burst", "Liên tiếp"), ("spaced", "Nghỉ 40 giây"), ("longIdle", "Nghỉ 4 phút")):
        rows = [row for row in data["rows"] if row["mode"] == mode]
        for queries in sorted({row["queries"] for row in rows}):
            values = sorted(row["ms"] for row in rows if row["queries"] == queries)
            p = [values[max(math.ceil(q * len(values)) - 1, 0)] for q in (0.5, 0.95)]
            swap = max(row["swapUsedMb"] for row in rows)
            table.append([label, queries, len(values), *p, values[-1], round(swap)])
    return table


def usage(folder: Path) -> list[list]:
    table = []
    for stage, label in (("understand", "Hiểu câu hỏi"), ("generate", "Trả lời")):
        rows = [row for row in read_rows(folder / f"results/dev/{stage}.jsonl").values() if sum(row["tokens"])]
        table.append([label, len(rows), *(sum(row["tokens"][i] for row in rows) for i in (0, 1))])
    return table


def full_eval(folder: Path, name: str) -> dict | None:
    """Chỉ đưa vào báo cáo khi cả lượt đã xong: số của vài câu đầu không đại diện."""
    data = read_json(folder / f"results/{name}/summary.json")
    if not data or data["progress"]["generate"][0] < data["progress"]["generate"][1] or data["answers"]["all"]["notJudged"]:
        return {"progress": data["progress"]} if data else None
    return {key: data[key] for key in ("progress", "retrieval", "answers", "latency")}


def test_run(folder: Path) -> dict | None:
    """Lượt test duy nhất: đối chiếu ngưỡng đã khóa, so theo cặp với chat cũ."""
    check, paired = (read_json(folder / f"results/{name}.json") for name in ("check-testFinal", "compare-testFinal-testRule"))
    if not check or not paired:
        return None
    summary = read_json(folder / "results/testFinal/summary.json")
    return {
        "check": check, "lock": read_json(folder / "lockTest.json")["codeCommit"], "cost": summary["cost"],
        "answers": summary["answers"], "retrieval": summary["retrieval"]["none"], "latency": summary["latency"],
        "paired": {name: paired[name]["all"] for name in ("hit5", "correct", "notRefused", "refused")},
    }  # fmt: skip


def enrich(folder: Path) -> list[dict]:
    """Bảng điểm từng lượt trích dữ liệu làm giàu, do lệnh enrichScore ghi."""
    rows = []
    for path in sorted((folder / "results/enrich").glob("*.score.json")):
        data = read_json(path)
        counts = {
            part: {name: [cell["correct"], cell["wrong"], cell["missed"]] for name, cell in data[part].items()}
            for part in ("raw", "kept")
        }
        rows.append({key: data[key] for key in ("run", "promptVersion", "scholarships", "seconds")} | counts)
    return rows


def main() -> None:
    folder, enrich_folder = (Path(arg).expanduser() for arg in sys.argv[1:3])
    numbers = {
        "goldset": goldset(folder), "retrieval": retrieval(folder), "misses": misses(folder),
        "ruleMisses": rule_misses(folder), "judge": judge(folder), "latency": latency(folder), "usage": usage(folder),
        "dev": full_eval(folder, "dev"), "test": test_run(folder), "enrich": enrich(enrich_folder),
    }  # fmt: skip
    (HERE / "numbers.json").write_text(json.dumps(numbers, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({key: numbers[key] for key in ("misses", "ruleMisses", "latency", "usage", "dev")}, ensure_ascii=False)[:2500])


if __name__ == "__main__":
    main()
