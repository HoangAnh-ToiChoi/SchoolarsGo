"""Chủ dự án tự chấm câu trả lời: tạo trang chấm mù, rồi tính cổng 2, 3, 4 (mã T3, T11). Không gọi LLM.

    uv run python eval/humanScore.py page testV2Final testV2Rule ~/Downloads/chamCauTraLoi.html
    uv run python eval/humanScore.py score testV2Final testV2Rule ~/Downloads/chamCauTraLoi-ketQua.json

Trang gồm mọi câu của lượt thứ nhất và 50 câu của lượt thứ hai (chat theo luật), trộn lẫn, chỉ mang mã c001…:
người chấm không thấy tên lượt, điểm của giám khảo AI. `score` thoát mã 1 khi chưa đạt ngưỡng hoặc chưa
chấm đủ.
"""

import argparse
import json
import random
import sys
from collections import defaultdict
from math import sqrt
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot.evaluation.compare import mcnemar_p  # noqa: E402

TEMPLATE = HERE / "gradePage.html"
SEED = 20261224
RULE_SAMPLE = 50
RIGHT, WRONG = "Đúng", "Sai"
MIN_RIGHT_SHARE = 130 / 150
MIN_STYLE, MAX_LOW_STYLE_SHARE, LOW_STYLE = 4.3, 0.05, 3
MIN_LEAD, MAX_P = 20, 0.05
GUIDE = (
    "Đúng: đủ mọi ý ở phần Phải có và không có thông tin sai. Thiếu một ý hoặc sai một chỗ là Sai.",
    "Văn phong 5: đọc trôi chảy, trả lời thẳng câu hỏi. 3: hiểu được nhưng cứng hoặc dài dòng. 1: khó hiểu.",
    "Hai điểm này tách nhau: câu sai vẫn có thể viết mượt, câu đúng vẫn có thể viết dở.",
    "Phím tắt: D là đúng, S là sai, 1 đến 5 là văn phong, Enter sang câu chưa chấm, mũi tên để lùi và tới.",
    "Mọi câu tính theo ngày 23/12/2026. Trang tự lưu, đóng giữa chừng không mất.",
)


def read_lines(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def read_answers(run: str) -> dict[str, str]:
    """Câu lỗi là câu trả lời trống: vẫn đưa ra chấm, không được lặng lẽ rời mẫu số."""
    turns = {turn["id"]: turn for turn in read_lines(HERE / f"results/{run}/generate.jsonl")}
    return {key: "" if turn["error"] else turn["answer"] for key, turn in turns.items()}


def pick_sample(items: list[dict], size: int = RULE_SAMPLE) -> list[str]:
    """Chia theo tỷ lệ từng nhóm câu (phần dư lớn nhất), chọn trong nhóm bằng seed cố định."""
    groups = defaultdict(list)
    for item in items:
        groups[item["category"]].append(item["id"])
    quota = {name: size * len(ids) / len(items) for name, ids in groups.items()}
    taken = {name: int(share) for name, share in quota.items()}
    for name in sorted(quota, key=lambda n: (taken[n] - quota[n], n))[: size - sum(taken.values())]:
        taken[name] += 1
    rng = random.Random(SEED)
    return sorted(key for name in sorted(groups) for key in rng.sample(sorted(groups[name]), taken[name]))


def blind_order(items: list[dict], run: str, baseline: str) -> dict[str, tuple[str, str]]:
    """{mã trên trang: (lượt, id câu)}. Seed cố định nên dựng lại được, không cần cất file khóa riêng."""
    pairs = [(run, item["id"]) for item in items] + [(baseline, key) for key in pick_sample(items)]
    random.Random(SEED).shuffle(pairs)
    return {f"c{number:03d}": pair for number, pair in enumerate(pairs, start=1)}


def write_page(items: list[dict], run: str, baseline: str, path: Path) -> None:
    if path.exists():
        raise SystemExit(f"{path} đã có: đặt tên khác")
    questions = {item["id"]: item for item in items}
    answers = {name: read_answers(name) for name in (run, baseline)}
    order = blind_order(items, run, baseline)
    missing = [pair for pair in order.values() if pair[1] not in answers[pair[0]]]
    if missing:
        raise SystemExit(f"Thiếu {len(missing)} câu trả lời, ví dụ {missing[0]}: chạy cho đủ rồi mới chấm")
    cards = [
        {
            "id": code,
            "question": questions[key]["question"],
            "history": questions[key]["history"],
            "mustHave": questions[key]["mustHave"],
            "sample": questions[key]["answer"],
            "reply": answers[name][key],
        }
        for code, (name, key) in order.items()
    ]
    data = {"name": path.stem, "items": cards, "guide": GUIDE, "verdicts": [RIGHT, WRONG]}
    # Câu trả lời có thể chứa chữ lấy từ web: thoát dấu < để không đóng được thẻ script
    text = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    path.write_text(TEMPLATE.read_text(encoding="utf-8").replace("__DATA__", text), encoding="utf-8")
    print(f"{len(cards)} câu → {path}")


def wilson(right: int, total: int, z: float = 1.96) -> list[float]:
    share, spread = right / total, z * z / total
    middle = (share + spread / 2) / (1 + spread)
    half = z * sqrt(share * (1 - share) / total + spread / (4 * total)) / (1 + spread)
    return [round(middle - half, 4), round(middle + half, 4)]


def judge_agreement(run: str, grades: dict[str, bool]) -> dict:
    """Giám khảo AI và người chấm khớp bao nhiêu câu. Câu mẫu, câu lỗi không qua giám khảo nên không tính."""
    path = HERE / f"results/{run}/judge.jsonl"
    judged = {row["id"]: row["correctness"] == "correct" for row in read_lines(path)} if path.exists() else {}
    both = sorted(judged.keys() & grades.keys())
    return {
        "n": len(both),
        "same": sum(judged[key] == grades[key] for key in both),
        "judgeRightHumanWrong": [key for key in both if judged[key] and not grades[key]],
        "judgeWrongHumanRight": [key for key in both if not judged[key] and grades[key]],
    }


def score(items: list[dict], run: str, baseline: str, rows: list[dict]) -> dict:
    order = blind_order(items, run, baseline)
    found = {row["id"]: row for row in rows if row["id"] in order}
    waiting = [
        code
        for code in order
        if found.get(code, {}).get("verdict") not in (RIGHT, WRONG)
        or found[code].get("style") not in range(1, 6)
    ]
    if waiting:
        return {"passed": False, "waiting": waiting}

    right: dict[str, dict[str, bool]] = {run: {}, baseline: {}}
    style: dict[str, list[int]] = {run: [], baseline: []}
    for code, (name, key) in order.items():
        right[name][key] = found[code]["verdict"] == RIGHT
        style[name].append(found[code]["style"])
    mine, old = right[run], right[baseline]
    better = sum(mine[key] and not old[key] for key in old)
    worse = sum(old[key] and not mine[key] for key in old)
    groups = defaultdict(list)
    for item in items:
        groups[item["category"]].append(mine[item["id"]])
    total, low = sum(mine.values()), sum(value < LOW_STYLE for value in style[run])
    average = sum(style[run]) / len(style[run])
    gates = {
        "right": total / len(mine) >= MIN_RIGHT_SHARE,
        "style": average >= MIN_STYLE and low / len(style[run]) <= MAX_LOW_STYLE_SHARE,
        "beatsRules": better - worse >= MIN_LEAD and mcnemar_p(better, worse) < MAX_P,
    }
    return {
        "passed": all(gates.values()),
        "waiting": [],
        "gates": gates,
        "right": {"n": len(mine), "right": total, "ci95": wilson(total, len(mine))},
        "byCategory": {name: [sum(values), len(values)] for name, values in sorted(groups.items())},
        "style": {
            "average": round(average, 2),
            "below3": low,
            "baselineAverage": round(sum(style[baseline]) / len(style[baseline]), 2),
        },
        "againstRules": {
            "n": len(old),
            "right": sum(mine[key] for key in old),
            "baselineRight": sum(old.values()),
            "better": better,
            "worse": worse,
            "p": mcnemar_p(better, worse),
        },
        "judge": judge_agreement(run, mine),
        "wrong": sorted(key for key, value in mine.items() if not value),
        "notes": {order[code][1]: row["note"] for code, row in found.items() if row.get("note", "").strip()},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="chủ dự án chấm câu trả lời của phiên bản 2")
    parser.add_argument("action", choices=("page", "score"))
    parser.add_argument("run", help="lượt chatbot AI trong eval/results")
    parser.add_argument("baseline", help="lượt chat theo luật")
    parser.add_argument("path", type=Path, help="trang HTML cần tạo, hoặc file kết quả đã tải")
    parser.add_argument("--goldset", type=Path, default=HERE / "testV2.jsonl")
    args = parser.parse_args()
    all_items = read_lines(args.goldset)
    if args.action == "page":
        write_page(all_items, args.run, args.baseline, args.path.expanduser())
        sys.exit(0)
    graded = json.loads(args.path.expanduser().read_text(encoding="utf-8"))
    result = score(all_items, args.run, args.baseline, graded)
    output = json.dumps(result, ensure_ascii=False, indent=1)
    (HERE / f"results/human-{args.run}.json").write_text(output + "\n", encoding="utf-8")
    print(output)
    sys.exit(0 if result["passed"] else 1)
