"""Sinh viên dùng thử (SPEC mục 7.4, mã T12): tạo phiếu ghi rồi tính số từ phiếu. Không gọi LLM.

    uv run python eval/userStudy.py sheet 6 ~/Downloads/phieuDungThu.csv
    uv run python eval/userStudy.py score ~/Downloads/phieuDungThu.csv

Mỗi bạn làm 5 nhiệm vụ trên cả hai bản, đổi thứ tự bản xen kẽ giữa các bạn. Phiếu chỉ ghi mã P1, P2…,
không ghi tên. `score` thoát mã 1 khi chưa đạt ngưỡng hoặc phiếu còn ô trống.
"""

import argparse
import csv
import json
import sys
from pathlib import Path

VERSIONS = ("ai", "rule")
TASKS = 5
MIN_PARTICIPANTS, MAX_PARTICIPANTS = 5, 8
MIN_CORRECT_SHARE, MIN_SATISFACTION = 0.8, 4.0
COLUMNS = ("participant", "version", "task", "correct", "seconds", "satisfaction", "note")


def sheet_rows(participants: int) -> list[dict]:
    """Bạn lẻ dùng chatbot AI trước, bạn chẵn dùng chat theo luật trước. Dòng xếp đúng thứ tự làm."""
    if not MIN_PARTICIPANTS <= participants <= MAX_PARTICIPANTS:
        raise SystemExit(f"Cần {MIN_PARTICIPANTS} đến {MAX_PARTICIPANTS} bạn")
    return [
        {**dict.fromkeys(COLUMNS, ""), "participant": f"P{number}", "version": version, "task": task}
        for number in range(1, participants + 1)
        for version in (VERSIONS if number % 2 else VERSIONS[::-1])
        for task in range(1, TASKS + 1)
    ]


def problem(row: dict) -> str | None:
    if row["version"] not in VERSIONS:
        return "version phải là ai hoặc rule"
    if row["correct"] not in ("0", "1"):
        return "correct phải là 0 hoặc 1"
    if not row["seconds"].isdigit():
        return "seconds phải là số giây"
    if row["satisfaction"] not in ("1", "2", "3", "4", "5"):
        return "satisfaction phải từ 1 đến 5"
    return None


def summary(rows: list[dict]) -> dict:
    return {
        "tasks": len(rows),
        "correct": sum(int(row["correct"]) for row in rows),
        "correctShare": round(sum(int(row["correct"]) for row in rows) / len(rows), 4),
        "medianSeconds": median([int(row["seconds"]) for row in rows]),
        "satisfaction": round(sum(int(row["satisfaction"]) for row in rows) / len(rows), 2),
    }


def median(values: list[int]) -> float:
    ordered, half = sorted(values), len(values) // 2
    return ordered[half] if len(values) % 2 else (ordered[half - 1] + ordered[half]) / 2


def score(rows: list[dict]) -> dict:
    """Vài người chỉ đủ để mô tả: báo số từng người, không kiểm định."""
    errors = [f"dòng {number}: {why}" for number, row in enumerate(rows, start=2) if (why := problem(row))]
    seen = [(row["participant"], row["version"], row["task"]) for row in rows]
    people = sorted({row["participant"] for row in rows})
    expected = {(p, v, str(t)) for p in people for v in VERSIONS for t in range(1, TASKS + 1)}
    if missing := expected - set(seen):
        errors.append(f"thiếu {len(missing)} dòng, ví dụ {min(missing)}")
    if len(seen) != len(set(seen)):
        errors.append("có dòng ghi trùng")
    if len(people) < MIN_PARTICIPANTS:
        errors.append(f"mới có {len(people)} bạn, cần ít nhất {MIN_PARTICIPANTS}")
    if errors:
        return {"passed": False, "errors": errors}
    overall = {v: summary([row for row in rows if row["version"] == v]) for v in VERSIONS}
    gates = {
        "correct": overall["ai"]["correctShare"] >= MIN_CORRECT_SHARE,
        "beatsRules": overall["ai"]["correct"] > overall["rule"]["correct"],
        "satisfaction": overall["ai"]["satisfaction"] >= MIN_SATISFACTION,
    }
    by_person = {
        person: {
            v: summary([r for r in rows if r["participant"] == person and r["version"] == v])
            for v in VERSIONS
        }
        for person in people
    }
    return {
        "passed": all(gates.values()),
        "errors": [],
        "gates": gates,
        "participants": len(people),
        "overall": overall,
        "byParticipant": by_person,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="phiếu và số đo của buổi sinh viên dùng thử")
    actions = parser.add_subparsers(dest="action", required=True)
    make = actions.add_parser("sheet")
    make.add_argument("participants", type=int)
    make.add_argument("path", type=Path)
    read = actions.add_parser("score")
    read.add_argument("path", type=Path)
    args = parser.parse_args()
    path = args.path.expanduser()
    # utf-8-sig: bảng tính mở đúng tiếng Việt ở cột ghi chú
    if args.action == "sheet":
        rows = sheet_rows(args.participants)
        with path.open("x", encoding="utf-8-sig", newline="") as file:
            writer = csv.DictWriter(file, COLUMNS)
            writer.writeheader()
            writer.writerows(rows)
        print(f"{len(rows)} dòng → {path}")
        return
    with path.open(encoding="utf-8-sig", newline="") as file:
        result = score(list(csv.DictReader(file)))
    print(json.dumps(result, ensure_ascii=False, indent=1))
    sys.exit(0 if result["passed"] else 1)


if __name__ == "__main__":
    main()
