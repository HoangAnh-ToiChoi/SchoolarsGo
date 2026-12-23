"""Đối chiếu một cặp lượt (chatbot, chat cũ) với ngưỡng đã khóa. Không gọi LLM.

uv run python eval/checkLock.py testFinal testRule
uv run python eval/checkLock.py testV2Final testV2Rule --lock eval/lockTestV2.json
"""

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def values(summary: dict, variant: str) -> dict[str, tuple[float, str]]:
    """Mỗi thước đo: (giá trị, mẫu)."""
    answers, found = summary["answers"], summary["retrieval"][variant]["all"]
    every, handled = answers["all"], answers["handledAll"]
    wrong, refused = answers["wrongRefusal"], answers["refusalAll"]
    done, total = summary["progress"]["generate"]
    return {
        "hit5": (found["hit5"], f"n={found['n']}"),
        "correctness": (every["correctness"], f"n={every['correctnessN']}"),
        "faithfulness": (every["faithfulness"], f"n={every['faithfulnessN']}"),
        "handled": (handled["handled"] / handled["n"], f"{handled['handled']}/{handled['n']}"),
        "wrongRefusal": (wrong["refused"] / wrong["n"], f"{wrong['refused']}/{wrong['n']}"),
        "errors": (every["errors"] + every["notJudged"] + total - done, f"{done}/{total} câu"),
        "refused": (refused["refused"] / refused["n"], f"{refused['refused']}/{refused['n']}"),
    }


def passed(value: float, rule: dict) -> bool:
    return value >= rule["min"] if "min" in rule else value <= rule["max"]


def main(name: str, baseline: str, lock_path: Path) -> None:
    lock = read(lock_path)
    measured, old = (
        values(
            read(HERE / f"results/{run}/summary.json"), read(HERE / f"results/{run}/config.json")["variant"]
        )
        for run in (name, baseline)
    )
    config = read(HERE / f"results/{name}/config.json")
    changed = [key for key, value in lock["config"].items() if config.get(key) != value]
    print(f"Cấu hình khớp bản khóa: {'có' if not changed else f'KHÔNG, khác ở {changed}'}")
    result = {}
    for metric, rule in lock["thresholds"].items():
        value, sample = measured[metric]
        result[metric] = {"value": value, "sample": sample, "rule": rule, "passed": passed(value, rule)}
        verdict = "ĐẠT" if result[metric]["passed"] else "TRƯỢT"
        print(f"{metric:13} {value:.4f} ({sample}) · {rule} · {verdict} · chat cũ {old[metric][0]:.4f}")
    value, sample = measured["refused"]
    print(f"refused       {value:.4f} ({sample}) · chỉ báo kèm · chat cũ {old['refused'][0]:.4f}")
    out = {"configChanged": changed, "thresholds": result, "refused": measured["refused"], "baseline": old}
    path = HERE / f"results/check-{name}.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="đối chiếu một cặp lượt với ngưỡng đã khóa")
    parser.add_argument("name", help="lượt chatbot trong eval/results")
    parser.add_argument("baseline", help="lượt chat theo luật")
    parser.add_argument("--lock", type=Path, default=HERE / "lockTest.json")
    args = parser.parse_args()
    main(args.name, args.baseline, args.lock)
