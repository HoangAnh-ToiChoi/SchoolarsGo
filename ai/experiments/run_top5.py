"""5 học bổng đầu của mỗi phương án trên cùng tập ứng viên trong data/snapshot.json.

Chạy trong ai/, sau rank_snapshot.py (chatbot/) và rulesTop5.mjs:
  uv run --extra embed python -m experiments.run_top5
Ghi experiments/top5.json (chỉ có id) và experiments/config.json (cấu hình đã khóa). Hồ sơ gửi đi đúng như
recommendScholarships gửi: ngành, bậc, GPA, chứng chỉ.
"""

import hashlib
import json
import time
from pathlib import Path

from app.rankers import build_ranker
from app.rankers.base import Ranker
from app.schemas import MAX_ITEMS, RankRequest

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
TOP = 5
LOAD_SECONDS = 60


def ready_ranker(name: str) -> Ranker:
    ranker = build_ranker(name)
    end = time.monotonic() + LOAD_SECONDS
    while not ranker.ready:
        if time.monotonic() > end:
            raise SystemExit(f"{name} chưa sẵn sàng, xem ai/README.md")
        time.sleep(0.1)
    return ranker


def top5(ranker: Ranker, profile: dict, items: list[dict]) -> list[str]:
    results = []
    for start in range(0, len(items), MAX_ITEMS):
        body = {
            "profile": profile,
            "items": items[start : start + MAX_ITEMS],
            "options": {"limit": MAX_ITEMS},
        }
        results += ranker.rank(RankRequest.model_validate(body)).results
    results.sort(key=lambda result: (-result.score, result.id))
    return [result.id for result in results[:TOP]]


def write(name: str, value: dict) -> None:
    (HERE / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    raw = (DATA / "snapshot.json").read_bytes()
    snapshot = json.loads(raw)
    methods, models = {}, {}
    for name in ("mock", "tfidf", "embed"):
        ranker = ready_ranker(name)
        models[name] = ranker.name
        methods[name] = {
            key: top5(ranker, profile["rank"], [snapshot["items"][each] for each in profile["candidates"]])
            for key, profile in snapshot["profiles"].items()
        }
    methods["rules"] = json.loads((DATA / "rulesTop5.json").read_text(encoding="utf-8"))
    models["rules"] = "RecommendService của backend, hồ sơ chưa bật AI"

    write("top5.json", methods)
    write(
        "config.json",
        {
            "snapshotTakenOn": snapshot["takenOn"],
            "snapshotSha256": hashlib.sha256(raw).hexdigest(),
            "models": models,
            "candidates": {key: len(each["candidates"]) for key, each in snapshot["profiles"].items()},
        },
    )
    print(json.dumps(models, ensure_ascii=False))


if __name__ == "__main__":
    main()
