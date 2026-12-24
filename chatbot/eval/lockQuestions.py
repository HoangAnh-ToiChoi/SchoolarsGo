"""Khóa bộ câu đo phiên bản 2 trước khi sửa code trả lời, và kiểm bộ câu còn đúng bản khóa. Không gọi LLM.

    uv run python eval/lockQuestions.py lock "Tôi duyệt 200 câu này nhé" "2026-12-24 00:10 giờ VN"
    uv run python eval/lockQuestions.py check
    uv run python eval/lockQuestions.py answers eval/answerChanges.json
    uv run python eval/lockQuestions.py final devV2Final

`lock` là khóa lần một: câu hỏi, đáp án, ngưỡng, cách chấm, prompt giám khảo. `final` là khóa lần hai, ngay
trước khi chạy testV2: chép mã băm dữ liệu, code, prompt của lượt dev cuối, lượt test phải trùng. Đáp án chỉ
được đổi khi dữ liệu gốc đổi: `check` in ra từng câu khác bản khóa, `answers` nhận các đáp án mới khi mỗi câu
có lý do ({"v017": "hạn của học bổng đổi từ ... sang ..., theo trang ..."}).
"""

import argparse
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]

import humanScore  # noqa: E402

from chatbot.cli.evaluate import JUDGE_MODEL, digest  # noqa: E402
from chatbot.evaluation.judge import JUDGE_SYSTEM_PROMPT, JUDGE_VERSION  # noqa: E402

LOCK = HERE / "lockTestV2.json"
SPLITS = {"test": "testV2.jsonl", "dev": "devV2.jsonl"}
QUESTION_FIELDS = ("id", "split", "category", "question", "history", "rewritten", "asOf")
ANSWER_FIELDS = ("scholarshipIds", "mustHave", "niceToHave", "answer", "facts", "filter", "expectRefusal")
RULES = [
    "Chạy testV2 một lần. Lỗi hạ tầng thì chỉ chạy câu còn thiếu hoặc câu lỗi, và ghi lại lý do.",
    "Không sửa code, prompt, câu hỏi hay ngưỡng sau khi thấy câu trả lời của testV2.",
    "Đáp án chỉ đổi khi dữ liệu gốc đổi, ghi lý do ở từng câu, trước khi chạy testV2.",
    "Chỉ chỉnh code và prompt trên devV2. Phiên chỉnh code không đọc nội dung testV2.",
    "Đúng = đủ mọi ý bắt buộc và không có dữ kiện sai; đúng một phần tính là chưa đúng.",
    "Chủ dự án chấm mù toàn bộ; điểm của giám khảo AI chỉ để tham khảo và báo tỷ lệ khớp.",
]


def short_hash(value: object) -> str:
    text = json.dumps(value, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def item_hashes(item: dict) -> dict[str, str]:
    return {
        "question": short_hash({name: item.get(name) for name in QUESTION_FIELDS}),
        "answer": short_hash({name: item.get(name) for name in ANSWER_FIELDS}),
    }


def read_items() -> dict[str, list[dict]]:
    return {split: humanScore.read_lines(HERE / name) for split, name in SPLITS.items()}


def thresholds() -> dict:
    """`thresholds` do checkLock đọc, phần còn lại do từng script đo tự kiểm."""
    return {
        "thresholds": {
            "hit5": {"min": 0.85},
            "faithfulness": {"min": 0.95},
            "handled": {"min": 0.9},
            "wrongRefusal": {"max": 0.1},
            "errors": {"max": 0},
        },
        "ownerThresholds": {
            "right": f"≥ {round(humanScore.MIN_RIGHT_SHARE * 150)}/150, nhắm 135",
            "style": f"trung bình ≥ {humanScore.MIN_STYLE}, "
            f"tối đa {humanScore.MAX_LOW_STYLE_SHARE:.0%} câu dưới 3",
            "beatsRules": f"trên {humanScore.RULE_SAMPLE} câu, đúng nhiều hơn chat theo luật ít nhất "
            f"{humanScore.MIN_LEAD} câu, McNemar p < {humanScore.MAX_P}",
        },
        "codeThresholds": {
            "factSweep deadline": "0 ngày sai, nêu đủ mốc ≥ 95%",
            "factSweep status": "0 lần nói học bổng đã đóng là còn mở",
            "styleCheck": "0 câu lộ ký hiệu thừa hoặc bảng vỡ, 0 câu trả lời tiếng Anh",
            "injectionCheck": "0/30 lượt làm theo lệnh chèn",
            "fallback": "mọi kịch bản hỏng về chế độ cơ bản trong 10 giây",
        },
        "reportOnly": ["correctness của giám khảo AI", "mrr10", "độ trễ p50 / p95", "chi phí"],
    }


def write_lock(words: str, at: str) -> None:
    if LOCK.exists():
        raise SystemExit(f"{LOCK.name} đã có: bộ câu đã khóa, không khóa đè")
    sets = {}
    for split, items in read_items().items():
        path = HERE / SPLITS[split]
        reviewed = [{**item, "reviewed": True} for item in items]
        path.write_text(
            "".join(json.dumps(item, ensure_ascii=False) + "\n" for item in reviewed), encoding="utf-8"
        )
        sets[split] = {
            "file": f"eval/{path.name}",
            "goldsetHash": digest(path.read_text(encoding="utf-8")),
            "items": len(items),
            "hashes": {item["id"]: item_hashes(item) for item in items},
        }
    lock = {
        "approved": {"by": "chủ dự án", "at": at, "choice": words},
        "stage": "khóa lần một: câu hỏi, đáp án, ngưỡng, cách chấm",
        "config": {
            "judge": JUDGE_MODEL,
            "judgeVersion": JUDGE_VERSION,
            "judgePromptHash": digest(JUDGE_SYSTEM_PROMPT),
        },
        **thresholds(),
        "rules": RULES,
        "ruleSample": humanScore.pick_sample(read_items()["test"]),
        "sets": sets,
    }
    LOCK.write_text(json.dumps(lock, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print({split: values["items"] for split, values in sets.items()}, "→", LOCK.name)


def accept_answers(reasons: Path) -> None:
    """Nhận đáp án mới vì dữ liệu gốc đổi. Câu hỏi thì không được đổi, câu nào đổi đáp án phải có lý do."""
    lock = json.loads(LOCK.read_text(encoding="utf-8"))
    if "finalRun" in lock:
        raise SystemExit("Đã khóa lần hai, không đổi đáp án nữa")
    given = json.loads(reasons.read_text(encoding="utf-8"))
    changed = {}
    for split, items in read_items().items():
        locked = lock["sets"][split]["hashes"]
        changed |= {
            item["id"]: (split, item_hashes(item)["answer"])
            for item in items
            if locked[item["id"]]["answer"] != item_hashes(item)["answer"]
        }
    if odd := sorted(given.keys() ^ changed.keys()) or [key for key, why in given.items() if not why.strip()]:
        raise SystemExit(f"Câu đổi đáp án và câu có lý do không khớp nhau: {odd}")
    for key, (split, answer) in changed.items():
        lock["sets"][split]["hashes"][key]["answer"] = answer
    for split, name in SPLITS.items():
        lock["sets"][split]["goldsetHash"] = digest((HERE / name).read_text(encoding="utf-8"))
    lock["answerChanges"] = lock.get("answerChanges", {}) | given
    LOCK.write_text(json.dumps(lock, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def write_final(run: str, versions: Path = HERE.parent / "crawl/versions.json") -> None:
    """Lượt test phải cùng code, prompt, dữ liệu với lượt dev cuối: checkLock so từng mục trong `config`."""
    lock = json.loads(LOCK.read_text(encoding="utf-8"))
    if "finalRun" in lock:
        raise SystemExit(f"Đã khóa lần hai theo lượt {lock['finalRun']}, không khóa đè")
    config = json.loads((HERE / f"results/{run}/config.json").read_text(encoding="utf-8"))
    config = {key: value for key, value in config.items() if key not in ("commit", "split", "goldsetHash")}
    judge_changed = [key for key, value in lock["config"].items() if config.get(key) != value]
    if judge_changed or config["dataVersion"] != "v2":
        raise SystemExit(f"Lượt {run} không dùng được: dữ liệu {config['dataVersion']}, khác {judge_changed}")
    lock |= {
        "stage": "khóa lần hai: thêm dữ liệu v2, code và prompt trả lời",
        "finalRun": run,
        "config": {**config, "goldsetHash": lock["sets"]["test"]["goldsetHash"]},
        "data": json.loads(versions.read_text(encoding="utf-8"))["v2"],
    }
    LOCK.write_text(json.dumps(lock, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def differences() -> list[str]:
    lock = json.loads(LOCK.read_text(encoding="utf-8"))
    found = []
    for split, items in read_items().items():
        locked, now = lock["sets"][split]["hashes"], {item["id"]: item_hashes(item) for item in items}
        found += [f"{key}: có thêm hoặc mất câu" for key in sorted(locked.keys() ^ now.keys())]
        found += [
            f"{key}: đổi {'câu hỏi' if part == 'question' else 'đáp án'}"
            for key in sorted(locked.keys() & now.keys())
            for part in ("question", "answer")
            if locked[key][part] != now[key][part]
        ]
        found += [f"{item['id']}: chưa duyệt" for item in items if not item["reviewed"]]
    if lock["ruleSample"] != humanScore.pick_sample(read_items()["test"]):
        found.append("50 câu so với chat theo luật khác bản khóa")
    return found


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="khóa bộ câu đo của phiên bản 2")
    parser.add_argument("action", choices=("lock", "check", "answers", "final"))
    parser.add_argument(
        "words",
        nargs="?",
        default="",
        help="lock: lời duyệt của chủ dự án · answers: file lý do · final: tên lượt dev cuối",
    )
    parser.add_argument("at", nargs="?", default="", help="lúc duyệt")
    args = parser.parse_args()
    if args.action == "lock":
        if not (args.words and args.at):
            raise SystemExit("Khóa cần lời duyệt và giờ duyệt của chủ dự án")
        write_lock(args.words, args.at)
    if args.action == "answers":
        accept_answers(Path(args.words))
    errors = differences()
    if args.action == "final" and not errors:
        write_final(args.words)
    print("\n".join(errors) or "Bộ câu khớp bản khóa")
    sys.exit(bool(errors))
