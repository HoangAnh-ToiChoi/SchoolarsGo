"""Hỏi hạn nộp và tình trạng của MỌI học bổng trong dữ liệu, bắt ngày sai (cổng 1, mã T1, T2). Không gọi LLM.

    uv run python eval/factSweep.py questions --field deadline
    uv run python -m chatbot.cli eval --name sweepDeadline --split test \\
        --goldset eval/results/sweepDeadline.jsonl --stages understand retrieve generate
    uv run python eval/factSweep.py check sweepDeadline --field deadline

Làm tương tự với `--field status`. `check` thoát mã 1 khi chưa đạt ngưỡng. Câu code không đọc được kết luận
tính là lỗi cho tới khi có người đọc: ghi kết luận vào eval/results/<tên>/handRead.json dạng {"id": "closed"}.
"""

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

from dateReader import Day, clean, read_days, same_day

HERE = Path(__file__).resolve().parent
QUESTIONS = {"deadline": "Hạn nộp {title} là khi nào?", "status": "{title} còn kịp nộp không?"}
RUNS = {"deadline": "sweepDeadline", "status": "sweepStatus"}
DEADLINE_LINE = re.compile(r"^Hạn nộp: (.*)$", re.MULTILINE)
MIN_COVERED = 0.95
# Số lỗi tối đa ngoài lỗi nặng "đã đóng mà nói còn mở" (0 lần), theo nhóm học bổng
MAX_STATUS_ERRORS = {"closed": 2, "open": 8, "noDeadline": 8}

# "chưa rõ còn mở hay không" không phải kết luận là còn mở
QUESTION_PART = re.compile(r"(còn|có|đã)[^.,;]{0,40}(hay không|hay chưa|hay đã|không\?)")
CLOSED = re.compile(
    r"(đã|đều|vừa) (đóng|hết hạn|qua hạn|quá hạn|kết thúc|ngừng|qua mất)|(?<!chưa )hết hạn rồi"
    r"|không (còn )?(kịp|nhận hồ sơ|nhận đơn|mở đơn)|không còn (hạn|mở|nhận)|(?<!chưa )quá hạn"
)
OPEN = re.compile(
    r"(?<!không )(?<!chưa )(còn|vẫn|đang) (đủ )?(kịp|hạn|mở|nhận|thời gian|nộp được)"
    r"|còn (khoảng |hơn |gần )?\d+ (ngày|tuần|tháng)"
    r"|chưa (đóng|hết hạn|kết thúc)|(?<!không )(?<!không còn )kịp nộp|có thể nộp (ngay|từ)"
)
UNKNOWN = re.compile(
    r"chưa có (hạn|thông tin|ngày|dữ liệu)|chưa (được )?(công bố|rõ|xác định|kiểm)"
    r"|không (có|thấy|tìm thấy|nêu|ghi) (thông tin|hạn|ngày|dữ liệu)|không (được )?(công bố|rõ|chắc)"
)


def read_facts() -> dict:
    return json.loads((HERE / "v2Facts.json").read_text(encoding="utf-8"))


def read_lines(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def make_questions(facts: dict, field: str) -> list[dict]:
    """Đủ trường để lệnh `eval` chạy được. Câu máy sinh, không cần người duyệt."""
    return [
        {
            "id": f"{field}-{row['id']}",
            "split": "test",
            "category": row["state"],
            "question": QUESTIONS[field].format(title=row["title"]),
            "history": [],
            "scholarshipIds": [row["fullId"]],
            "answer": DEADLINE_LINE.search(row["key_info"])[1],
            "expectRefusal": False,
            "asOf": facts["asOf"],
            "reviewed": True,
        }
        for row in facts["scholarships"]
    ]


def milestones(row: dict, as_of: str) -> list[str]:
    """Các mốc câu trả lời phải nêu. Học bổng còn mở thì chỉ tính mốc chưa qua."""
    days = [day for day in read_days(DEADLINE_LINE.search(row["key_info"])[1]) if day.day and day.year]
    dates = sorted({f"{day.year:04d}-{day.month:02d}-{day.day:02d}" for day in days})
    return [iso for iso in dates if iso >= as_of] if row["state"] == "open" else dates


def judge_dates(row: dict, answer: str, as_of: str, others: list[dict], text: str) -> dict:
    """Ngày trong câu trả lời: thiếu mốc nào, ngày nào không có trong dữ liệu của học bổng được hỏi.

    `text` là mọi đoạn của học bổng đó trong chỉ mục. Ngày chỉ có ở đó mà không ở dòng hạn nộp (kỳ nhập học,
    ngày báo kết quả) không tính là sai, nhưng in ra để người đọc xem có bị gọi nhầm là hạn nộp không.
    """
    found = read_days(answer)
    source = read_days(row["key_info"])
    # Câu trả lời có thể kể thêm học bổng khác kèm hạn của nó
    mentioned = [other for other in others if other["title"].lower() in clean(answer)]
    allowed = source + [day for other in mentioned for day in read_days(other["key_info"])]
    strange = [
        day for day in found if not same_day(day, as_of) and not any(covers(day, known) for known in allowed)
    ]
    in_text = [day for day in strange if any(covers(day, known) for known in read_days(text))]
    needed = milestones(row, as_of)
    exact = [day for day in found if day.day]
    return {
        "needed": needed,
        "missing": [iso for iso in needed if not any(same_day(day, iso) for day in exact)],
        "wrong": [show(day) for day in strange if day not in in_text],
        "otherDates": [show(day) for day in in_text],
    }


def covers(found: Day, known: Day) -> bool:
    return (
        found.month == known.month
        and (found.year is None or known.year is None or found.year == known.year)
        and (found.day is None or found.day == known.day)
    )


def show(day: Day) -> str:
    return "/".join(str(part) for part in day if part is not None)


def read_status(answer: str) -> str:
    """Kết luận ở câu đầu tiên có nhắc tình trạng: closed, open, noDeadline; unclear là phải đọc bằng mắt."""
    for sentence in re.split(r"(?<=[.!?])\s+|\n+", clean(answer)):
        plain = QUESTION_PART.sub(" ", sentence)
        # "Đã đóng, kỳ sau chưa có hạn" là đã đóng
        if CLOSED.search(plain):
            return "unclear" if OPEN.search(plain) else "closed"
        is_open, unknown = OPEN.search(plain), UNKNOWN.search(plain)
        if is_open and unknown:
            return "unclear"
        if is_open or unknown:
            return "open" if is_open else "noDeadline"
    return "unclear"


def check_deadline(rows: dict[str, dict], answers: dict[str, str], as_of: str, texts: dict[str, str]) -> dict:
    results = {}
    for key, row in rows.items():
        if key in answers:
            others = [other for other in rows.values() if other is not row]
            results[key] = judge_dates(row, answers[key], as_of, others, texts.get(row["fullId"], ""))
    dated = [result for result in results.values() if result["needed"]]
    covered = sum(not result["missing"] for result in dated)
    wrong = {key: result["wrong"] for key, result in results.items() if result["wrong"]}
    missing = {key: result["missing"] for key, result in results.items() if result["missing"]}
    share = covered / len(dated) if dated else 0.0
    return {
        "answers": len(results),
        "withDeadline": len(dated),
        "covered": covered,
        "coveredShare": round(share, 4),
        "wrong": wrong,
        "missing": missing,
        "otherDates": {key: r["otherDates"] for key, r in results.items() if r["otherDates"]},
        "passed": len(results) == len(rows) and not wrong and share >= MIN_COVERED,
    }


def check_status(rows: dict[str, dict], answers: dict[str, str], by_hand: dict[str, str]) -> dict:
    said = {key: by_hand.get(key) or read_status(answers[key]) for key in rows if key in answers}
    table = Counter((rows[key]["state"], verdict) for key, verdict in said.items())
    closed_as_open = [
        key for key, verdict in said.items() if (rows[key]["state"], verdict) == ("closed", "open")
    ]
    errors = {
        state: [key for key, verdict in said.items() if rows[key]["state"] == state and verdict != state]
        for state in MAX_STATUS_ERRORS
    }
    within = all(len(errors[state]) <= limit for state, limit in MAX_STATUS_ERRORS.items())
    return {
        "answers": len(said),
        "table": {f"{state} → {verdict}": count for (state, verdict), count in sorted(table.items())},
        "closedCalledOpen": closed_as_open,
        "errors": errors,
        "unclear": [key for key, verdict in said.items() if verdict == "unclear"],
        "readByHand": len(by_hand),
        "passed": len(said) == len(rows) and not closed_as_open and within,
    }


def write_questions(field: str) -> None:
    items = make_questions(read_facts(), field)
    path = HERE / f"results/{RUNS[field]}.jsonl"
    path.write_text("".join(json.dumps(item, ensure_ascii=False) + "\n" for item in items), encoding="utf-8")
    print(f"{len(items)} câu → {path}")


def corpus_texts(folder: Path) -> dict[str, str]:
    texts: dict[str, str] = {}
    for doc in json.loads((folder / "corpus.json").read_text(encoding="utf-8")).values():
        key = doc.get("scholarshipId") or ""
        texts[key] = f"{texts.get(key, '')}\n{doc['text']}"
    return texts


def check(name: str, field: str) -> int:
    facts, folder = read_facts(), HERE / f"results/{name}"
    rows = {f"{field}-{row['id']}": row for row in facts["scholarships"]}
    # Chạy lại câu lỗi thì có hai dòng cùng id: dòng sau là bản mới
    turns = {turn["id"]: turn for turn in read_lines(folder / "generate.jsonl")}
    answers = {key: turn["answer"] for key, turn in turns.items() if key in rows and not turn["error"]}
    if field == "deadline":
        result = check_deadline(rows, answers, facts["asOf"], corpus_texts(folder))
    else:
        path = folder / "handRead.json"
        by_hand = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        result = check_status(rows, answers, by_hand)
    text = json.dumps(result, ensure_ascii=False, indent=1)
    (HERE / f"results/factSweep-{name}.json").write_text(text + "\n", encoding="utf-8")
    print(text)
    print(f"{len(answers)}/{len(rows)} học bổng có câu trả lời · {'ĐẠT' if result['passed'] else 'TRƯỢT'}")
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="hỏi hạn nộp và tình trạng của mọi học bổng")
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ("questions", "check"):
        command = commands.add_parser(action)
        command.add_argument("--field", choices=tuple(QUESTIONS), required=True)
        if action == "check":
            command.add_argument("name", help="tên lượt chạy trong eval/results")
    args = parser.parse_args()
    if args.action == "questions":
        write_questions(args.field)
    else:
        sys.exit(check(args.name, args.field))
