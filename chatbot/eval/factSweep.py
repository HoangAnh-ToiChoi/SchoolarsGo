"""Hỏi hạn nộp và tình trạng của MỌI học bổng trong dữ liệu, bắt ngày sai (cổng 1, mã T1, T2). Không gọi LLM.

    uv run python eval/factSweep.py questions --field deadline
    uv run python -m chatbot.cli eval --name sweepDeadline --split test \\
        --goldset eval/results/sweepDeadline.jsonl --stages understand retrieve generate
    uv run python eval/factSweep.py check sweepDeadline --field deadline

Làm tương tự với `--field status`. `check` thoát mã 1 khi chưa đạt ngưỡng.

Câu code không tự kết luận được thì in ở mục ĐỌC TAY và chưa được tính là đạt: học bổng có nhiều mốc (nêu
đúng ngày vẫn có thể gán nhầm nhóm), ngày của một học bổng khác được nhắc tên, câu không rõ tình trạng. Người
đọc ghi kết luận vào eval/results/<tên>/handRead.json dạng {"id": "right"}. Deadline nhận right, wrong; status
nhận closed, open, noDeadline. Câu code đã đọc rõ thì file này không ghi đè được.
"""

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

from dateReader import Day, clean, read_days, same_day
from statusReader import read_status

HERE = Path(__file__).resolve().parent
QUESTIONS = {"deadline": "Hạn nộp {title} là khi nào?", "status": "{title} còn kịp nộp không?"}
RUNS = {"deadline": "sweepDeadline", "status": "sweepStatus"}
DEADLINE_LINE = re.compile(r"^Hạn nộp: (.*)$", re.MULTILINE)
# enrich/v2rows.py ghi kỳ đã đóng theo hai cách: biết ngày ("kỳ trước"), trang không ghi ngày ("kỳ gần nhất")
ROUND_OVER = re.compile(r"kỳ (?:trước|gần nhất) đã đóng")
MIN_COVERED = 0.95
READ_BY_HAND = ("right", "wrong")
# Số lỗi tối đa ngoài lỗi nặng "đã đóng mà nói còn mở" (0 lần), theo nhóm học bổng
MAX_STATUS_ERRORS = {"closed": 2, "open": 8, "noDeadline": 8}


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


def line_days(row: dict) -> set[str]:
    """Các mốc đủ ngày tháng năm ở dòng Hạn nộp."""
    days = read_days(DEADLINE_LINE.search(row["key_info"])[1])
    return {f"{day.year:04d}-{day.month:02d}-{day.day:02d}" for day in days if day.day and day.year}


def column(row: dict) -> list[dict]:
    """Cột deadlines, có cả hạn nộp đơn vào trường. Bảng sự kiện xuất trước 24/12/2026 chưa có cột này."""
    return row.get("deadlines") or []


def milestones(row: dict, as_of: str) -> list[str]:
    """Mốc câu trả lời phải nêu: mọi mốc chưa qua, kể cả hạn trường. Không còn mở thì thêm ngày đã đóng."""
    line = line_days(row)
    coming = {iso for iso in line | {entry["date"] for entry in column(row) if entry["date"]} if iso >= as_of}
    return sorted(coming if row["state"] == "open" else coming | line)


def has_several(row: dict) -> bool:
    """Nêu đúng ngày vẫn có thể gán nhầm nhóm, hoặc gọi hạn trường là hạn học bổng: code không biết được."""
    line = line_days(row)
    return len(line) > 1 or any(entry["date"] not in line for entry in column(row))


def fact_text(row: dict) -> str:
    """Mọi chữ có ngày của học bổng: khối Thông tin chính và cột deadlines."""
    entries = [f"{entry['date'] or ''} ; {entry['appliesTo']} ; {entry['note']}" for entry in column(row)]
    return "\n".join([row["key_info"], *entries])


def named_others(row: dict, answer: str, others: list[dict]) -> list[dict]:
    """Học bổng khác được nhắc đúng tên. Bỏ tên học bổng được hỏi trước: tên đó có khi chứa trọn tên kia."""
    plain = clean(answer).replace(clean(row["title"]), " ")
    return [other for other in others if other is not row and clean(other["title"]) in plain]


def judge_dates(row: dict, answer: str, as_of: str, others: list[dict], text: str) -> dict:
    """Ngày trong câu trả lời: thiếu mốc nào, ngày nào không có trong dữ liệu của học bổng được hỏi.

    `text` là mọi đoạn của học bổng đó trong chỉ mục. Ngày chỉ có ở đó mà không ở dòng hạn nộp (kỳ nhập học,
    ngày báo kết quả) không tính là sai, nhưng in ra để người đọc xem có bị gọi nhầm là hạn nộp không.
    `toRead` là lý do phải đọc tay: code thấy ngày có thật nhưng không biết câu trả lời gán nó cho ai.
    """
    found, known = read_days(answer), read_days(fact_text(row))
    strange = [day for day in found if not same_day(day, as_of) and not is_known(day, known)]
    borrowed = {
        day: other["title"]
        for other in (named_others(row, answer, others) if strange else [])
        for day in strange
        if is_known(day, read_days(fact_text(other)))
    }
    in_text = [day for day in strange if day not in borrowed and is_known(day, read_days(text))]
    needed = milestones(row, as_of)
    exact = [day for day in found if day.day]
    to_read = [f"ngày {show(day)} là của học bổng khác: {title}" for day, title in borrowed.items()]
    if has_several(row):
        to_read.append("nhiều mốc, xem ngày có gán đúng nhóm không")
    return {
        "needed": needed,
        "missing": [iso for iso in needed if not any(same_day(day, iso) for day in exact)],
        "wrong": [show(day) for day in strange if day not in borrowed and day not in in_text],
        "otherDates": [show(day) for day in in_text],
        "toRead": to_read,
    }


def is_known(found: Day, known: list[Day]) -> bool:
    return any(covers(found, day) for day in known)


def covers(found: Day, known: Day) -> bool:
    return (
        found.month == known.month
        and (found.year is None or known.year is None or found.year == known.year)
        and (found.day is None or found.day == known.day)
    )


def show(day: Day) -> str:
    return "/".join(str(part) for part in day if part is not None)


def apply_hand_read(by_hand: dict[str, str], asked: set[str], allowed: tuple) -> tuple[dict, list[str]]:
    """(kết luận được dùng, id bị bỏ qua). Người đọc chỉ quyết định câu code không tự kết luận được."""
    used = {key: verdict for key, verdict in by_hand.items() if key in asked and verdict in allowed}
    return used, sorted(by_hand.keys() - used.keys())


def check_deadline(
    rows: dict[str, dict], answers: dict[str, str], as_of: str, texts: dict[str, str], by_hand: dict[str, str]
) -> dict:
    everyone = list(rows.values())
    results = {
        key: judge_dates(row, answers[key], as_of, everyone, texts.get(row["fullId"], ""))
        for key, row in rows.items()
        if key in answers
    }
    wrong = {key: result["wrong"] for key, result in results.items() if result["wrong"]}
    asked = {key: r["toRead"] for key, r in results.items() if r["toRead"] and key not in wrong}
    used, ignored = apply_hand_read(by_hand, asked.keys(), READ_BY_HAND)
    wrong |= {key: ["người đọc thấy sai"] for key, verdict in used.items() if verdict == "wrong"}
    to_read = {key: why for key, why in asked.items() if key not in used}

    dated = [result for result in results.values() if result["needed"]]
    covered = sum(not result["missing"] for result in dated)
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
        "readByHand": used,
        "handReadIgnored": ignored,
        "toRead": to_read,
        "passed": len(results) == len(rows) and not wrong and not to_read and share >= MIN_COVERED,
    }


def accepted(row: dict) -> set[str]:
    """Kỳ trước đã đóng, kỳ sau chưa có hạn: nói đã đóng hay nói chưa có hạn đều đúng dữ liệu."""
    reopening = ROUND_OVER.search(DEADLINE_LINE.search(row["key_info"])[1])
    return {row["state"], "closed"} if reopening else {row["state"]}


def read_answer(row: dict, answer: str, everyone: list[dict]) -> str:
    verdict = read_status(answer, has_several(row))
    # "X đã đóng. Bạn xem Y, còn 8 ngày" không phải là nói ngược
    return "unclear" if verdict == "contradictory" and named_others(row, answer, everyone) else verdict


def check_status(rows: dict[str, dict], answers: dict[str, str], by_hand: dict[str, str]) -> dict:
    everyone = list(rows.values())
    read = {key: read_answer(row, answers[key], everyone) for key, row in rows.items() if key in answers}
    unclear = {key for key, verdict in read.items() if verdict == "unclear"}
    used, ignored = apply_hand_read(by_hand, unclear, tuple(MAX_STATUS_ERRORS))
    said = read | used
    to_read = {key: ["không rõ câu trả lời nói tình trạng nào"] for key in said if said[key] == "unclear"}
    table = Counter((rows[key]["state"], verdict) for key, verdict in said.items())
    closed_as_open = [
        key
        for key, verdict in said.items()
        if rows[key]["state"] == "closed" and verdict in ("open", "contradictory")
    ]
    errors = {
        state: [key for key in said if rows[key]["state"] == state and said[key] not in accepted(rows[key])]
        for state in MAX_STATUS_ERRORS
    }
    within = all(len(errors[state]) <= limit for state, limit in MAX_STATUS_ERRORS.items())
    # Chưa đọc hết câu về học bổng đã đóng thì chưa biết có câu nào nói là còn mở
    unread_closed = any(rows[key]["state"] == "closed" for key in to_read)
    return {
        "answers": len(said),
        "table": {f"{state} đọc ra {verdict}": count for (state, verdict), count in sorted(table.items())},
        "closedCalledOpen": closed_as_open,
        "contradictory": [key for key, verdict in said.items() if verdict == "contradictory"],
        "errors": errors,
        "readByHand": used,
        "handReadIgnored": ignored,
        "toRead": to_read,
        "passed": len(said) == len(rows) and not closed_as_open and not unread_closed and within,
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


def print_answer(row: dict, answer: str) -> None:
    school = [
        f"hạn trường {entry['date'] or 'chưa rõ ngày'} {entry['appliesTo']} {entry['note']}".strip()
        for entry in column(row)
        if entry["kind"] == "admission"
    ]
    print("    dữ liệu:", "; ".join([DEADLINE_LINE.search(row["key_info"])[1], *school]))
    print("    trả lời:", answer.strip().replace("\n", "\n      "))


def print_reading(result: dict, rows: dict[str, dict], answers: dict[str, str], path: Path) -> None:
    """Câu người đã đọc và câu còn phải đọc, kèm dữ liệu và câu trả lời để đọc ngay tại đây."""
    for key, verdict in result["readByHand"].items():
        print(f"Người đọc quyết định {key}: {verdict}")
    if result["handReadIgnored"]:
        print("Không dùng kết luận đọc tay, vì code đã đọc rõ hoặc ghi sai chữ:", result["handReadIgnored"])
    for key in result.get("contradictory", []):
        print(f"Nói ngược nhau, tính là sai: {key}")
        print_answer(rows[key], answers[key])
    if result["toRead"]:
        print(f"\nĐỌC TAY {len(result['toRead'])} câu, ghi kết luận vào {path}")
    for key, why in result["toRead"].items():
        print(f"- {key}: {'; '.join(why)}")
        print_answer(rows[key], answers[key])


def check(name: str, field: str) -> int:
    facts, folder = read_facts(), HERE / f"results/{name}"
    rows = {f"{field}-{row['id']}": row for row in facts["scholarships"]}
    # Chạy lại câu lỗi thì có hai dòng cùng id: dòng sau là bản mới
    turns = {turn["id"]: turn for turn in read_lines(folder / "generate.jsonl")}
    answers = {key: turn["answer"] for key, turn in turns.items() if key in rows and not turn["error"]}
    path = folder / "handRead.json"
    by_hand = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if field == "deadline":
        result = check_deadline(rows, answers, facts["asOf"], corpus_texts(folder), by_hand)
    else:
        result = check_status(rows, answers, by_hand)

    text = json.dumps(result, ensure_ascii=False, indent=1)
    (HERE / f"results/factSweep-{name}.json").write_text(text + "\n", encoding="utf-8")
    print(text)
    print_reading(result, rows, answers, path)
    if field == "deadline":
        print(f"\n{len(result['wrong'])} câu có ngày sai, {len(result['missing'])} câu thiếu mốc")
        print(f"{len(result['otherDates'])} câu có ngày lấy từ đoạn khác của nguồn, không tính là sai")
    print(f"{len(answers)}/{len(rows)} học bổng có câu trả lời, {len(result['toRead'])} câu còn phải đọc tay")
    print("ĐẠT" if result["passed"] else "CHƯA ĐẠT")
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
