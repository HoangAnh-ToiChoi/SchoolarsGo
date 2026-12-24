"""Chủ dự án tự chấm câu trả lời: tạo trang chấm mù, rồi tính cổng 2, 3, 4 (mã T3, T11). Không gọi LLM.

    uv run python eval/humanScore.py page testV2Final testV2Rule ~/Downloads/chamCauTraLoi.html
    uv run python eval/humanScore.py score testV2Final testV2Rule ~/Downloads/chamCauTraLoi-ketQua.json

Trang gồm mọi câu của lượt thứ nhất và 50 câu của lượt thứ hai (chat theo luật), trộn lẫn, chỉ mang mã c001…:
người chấm không thấy tên lượt, điểm của giám khảo AI. `score` thoát mã 1 khi chưa đạt ngưỡng hoặc chưa
chấm đủ.

Vài ngày sau, chấm lại 15 câu để biết người chấm có nhất quán không: cùng hai lệnh trên, thêm `--again` kèm
file kết quả lần một. `page` tạo trang 15 câu, `score` in độ khớp hai lần chấm, không có ngưỡng.
"""

import argparse
import json
import random
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot.evaluation.compare import mcnemar_p  # noqa: E402
from chatbot.evaluation.metrics import wilson  # noqa: E402

TEMPLATE = HERE / "gradePage.html"
SEED = 20261224
RULE_SAMPLE, AGAIN_SAMPLE = 50, 15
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
AGAIN_GUIDE = "Đây là lần chấm lại: chấm như câu mới, đừng mở kết quả lần một."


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


def is_graded(row: dict) -> bool:
    return row.get("verdict") in (RIGHT, WRONG) and row.get("style") in range(1, 6)


def pick_again(first: list[dict]) -> list[str]:
    """Mã các câu chấm lại. Seed cố định nên lúc tính độ khớp chọn lại ra đúng các câu này."""
    graded = sorted(row["id"] for row in first if is_graded(row))
    if len(graded) < AGAIN_SAMPLE:
        raise SystemExit(f"Lần một mới chấm {len(graded)} câu, cần ít nhất {AGAIN_SAMPLE}")
    return random.Random(SEED).sample(graded, AGAIN_SAMPLE)


def write_page(
    items: list[dict], run: str, baseline: str, path: Path, first: list[dict] | None = None
) -> None:
    """`first`: kết quả lần chấm một, có thì trang chỉ gồm các câu chấm lại và không mang theo điểm cũ."""
    if path.exists():
        raise SystemExit(f"{path} đã có: đặt tên khác")
    questions = {item["id"]: item for item in items}
    answers = {name: read_answers(name) for name in (run, baseline)}
    order, name, guide = blind_order(items, run, baseline), path.stem, GUIDE
    if first is not None:
        order = {code: order[code] for code in pick_again(first)}
        # Trang tự lưu theo tên: trùng tên với trang lần một thì mở ra đã có sẵn điểm cũ
        name, guide = f"{name}-lan2", (AGAIN_GUIDE, *GUIDE)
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
            "reply": answers[source][key],
        }
        for code, (source, key) in order.items()
    ]
    data = {"name": name, "items": cards, "guide": guide, "verdicts": [RIGHT, WRONG]}
    # Câu trả lời có thể chứa chữ lấy từ web: thoát dấu < để không đóng được thẻ script
    text = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    path.write_text(TEMPLATE.read_text(encoding="utf-8").replace("__DATA__", text), encoding="utf-8")
    print(f"{len(cards)} câu → {path}")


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


def self_agreement(order: dict[str, tuple[str, str]], first: list[dict], second: list[dict]) -> dict:
    """Cùng một người chấm hai lần khớp nhau bao nhiêu. Khớp thấp thì tỷ lệ đúng của lần một cũng lung lay."""
    codes = pick_again(first)
    old, new = ({row["id"]: row for row in rows} for rows in (first, second))
    waiting = [code for code in codes if not is_graded(new.get(code, {}))]
    if waiting:
        return {"waiting": waiting}

    changed = [code for code in codes if old[code]["verdict"] != new[code]["verdict"]]
    gaps = [abs(old[code]["style"] - new[code]["style"]) for code in codes]
    same = len(codes) - len(changed)
    return {
        "waiting": [],
        "n": len(codes),
        "sameVerdict": same,
        "ci95": wilson(same, len(codes)),
        "changed": [
            {"answer": order[code], "first": old[code]["verdict"], "second": new[code]["verdict"]}
            for code in changed
        ],
        "sameStyle": gaps.count(0),
        "styleWithin1": sum(gap <= 1 for gap in gaps),
    }


def score(items: list[dict], run: str, baseline: str, rows: list[dict]) -> dict:
    order = blind_order(items, run, baseline)
    found = {row["id"]: row for row in rows if row["id"] in order}
    waiting = [code for code in order if not is_graded(found.get(code, {}))]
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
    parser.add_argument("--again", type=Path, help="file kết quả lần chấm một, để chấm lại 15 câu")
    args = parser.parse_args()
    all_items = read_lines(args.goldset)
    first_grades = json.loads(args.again.expanduser().read_text(encoding="utf-8")) if args.again else None
    if args.action == "page":
        write_page(all_items, args.run, args.baseline, args.path.expanduser(), first_grades)
        sys.exit(0)
    graded = json.loads(args.path.expanduser().read_text(encoding="utf-8"))
    if first_grades is None:
        result = score(all_items, args.run, args.baseline, graded)
        out, done = HERE / f"results/human-{args.run}.json", result["passed"]
    else:
        result = self_agreement(blind_order(all_items, args.run, args.baseline), first_grades, graded)
        out, done = HERE / f"results/humanAgain-{args.run}.json", not result["waiting"]
    output = json.dumps(result, ensure_ascii=False, indent=1)
    out.write_text(output + "\n", encoding="utf-8")
    print(output)
    sys.exit(0 if done else 1)
