"""Đối chiếu một cặp lượt (chatbot, chat cũ) với ngưỡng đã khóa. Không gọi LLM.

uv run python eval/checkLock.py testFinal testRule
uv run python eval/checkLock.py testV2Final testV2Rule --lock eval/lockTestV2.json

Mỗi tỷ lệ in kèm số câu dùng để tính và số câu không đo được: 100% trên 2 câu không phải là 100%.
"""

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def never_scored(summary: dict, stage: str = "generate") -> int:
    """Câu chưa chạy, câu hỏng vì hết hạn mức LLM: không có mặt trong mẫu số nào."""
    done, total = summary["progress"][stage]
    return total - done + len(summary["quotaDamaged"])


def values(summary: dict, variant: str) -> dict[str, tuple[float | None, str]]:
    """Mỗi thước đo: (giá trị, mẫu). None là không đo được câu nào."""
    answers, found = summary["answers"], summary["retrieval"][variant]["all"]
    every, (done, total) = answers["all"], summary["progress"]["generate"]
    # Đếm từ từng dòng điểm, vì summary của lượt cũ chưa ghi sẵn số này
    undecided = {
        flag: sum(row["refused"] is None for row in summary["answerRows"] if row["expectRefusal"] is flag)
        for flag in (True, False)
    }

    def share(name: str, count: str, must_refuse: bool) -> tuple[float | None, str]:
        row, missing = answers[name], undecided[must_refuse]
        value = row[count] / row["n"] if row["n"] else None
        return value, f"{row[count]}/{row['n']}, không đo được {missing}"

    def score(name: str) -> tuple[float | None, str]:
        n = every[f"{name}N"]
        return every[name], f"n={n}, không đo được {every['n'] - n}"

    return {
        # Câu đã tra thì luôn đo được
        "hit5": (found["hit5"], f"n={found['n']}, không đo được {never_scored(summary, 'retrieve')}"),
        "correctness": score("correctness"),
        "faithfulness": score("faithfulness"),
        "handled": share("handledAll", "handled", True),
        "wrongRefusal": share("wrongRefusal", "refused", False),
        "errors": (every["errors"] + every["notJudged"] + total - done, f"{done}/{total} câu"),
        "refused": share("refusalAll", "refused", True),
    }


def passed(value: float | None, rule: dict) -> bool:
    if value is None:
        return False
    return value >= rule["min"] if "min" in rule else value <= rule["max"]


def show(measured: tuple[float | None, str]) -> str:
    value, sample = measured
    return f"{'không có số' if value is None else f'{value:.4f}'} ({sample})"


def main(name: str, baseline: str, lock_path: Path) -> None:
    lock = read(lock_path)
    summaries = {run: read(HERE / f"results/{run}/summary.json") for run in (name, baseline)}
    measured, old = (
        values(summary, read(HERE / f"results/{run}/config.json")["variant"])
        for run, summary in summaries.items()
    )
    config = read(HERE / f"results/{name}/config.json")
    changed = [key for key, value in lock["config"].items() if config.get(key) != value]
    print(f"Cấu hình khớp bản khóa: {'có' if not changed else f'KHÔNG, khác ở {changed}'}")
    result = {}
    for metric, rule in lock["thresholds"].items():
        value, sample = measured[metric]
        result[metric] = {"value": value, "sample": sample, "rule": rule, "passed": passed(value, rule)}
        verdict = "ĐẠT" if result[metric]["passed"] else "TRƯỢT"
        print(f"{metric:13} {show(measured[metric])} · {rule} · {verdict} · chat cũ {show(old[metric])}")
    print(f"refused       {show(measured['refused'])} · chỉ báo kèm · chat cũ {show(old['refused'])}")
    missing = {run: never_scored(summary) for run, summary in summaries.items()}
    for run, count in missing.items():
        if count:
            print(f"{run}: {count} câu chưa chạy hoặc hỏng vì hết hạn mức LLM, không nằm trong n ở trên")
    out = {
        "configChanged": changed,
        "thresholds": result,
        "refused": measured["refused"],
        "neverScored": missing,
        "baseline": old,
    }
    path = HERE / f"results/check-{name}.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="đối chiếu một cặp lượt với ngưỡng đã khóa")
    parser.add_argument("name", help="lượt chatbot trong eval/results")
    parser.add_argument("baseline", help="lượt chat theo luật")
    parser.add_argument("--lock", type=Path, default=HERE / "lockTest.json")
    args = parser.parse_args()
    main(args.name, args.baseline, args.lock)
