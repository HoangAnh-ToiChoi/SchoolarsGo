"""Kiểm testV2.jsonl và devV2.jsonl với bảng sự kiện v2Facts.json. Không cần .data/, không gọi LLM.

    uv run python eval/checkV2Questions.py

Lỗi (thoát mã 1): thiếu trường; id học bổng lạ; `facts` sai; ngày trong ý bắt buộc không có trong dữ liệu;
đáp án câu danh sách khác kết quả lọc lại; đáp án ghi chưa có hạn mà dữ liệu đã có; một học bổng quá 3 câu
hoặc nằm ở cả hai bộ (không tính câu danh sách); câu gần trùng nhau giữa hai bộ hoặc với goldset cũ.
Câu nối tiếp chỉ so câu đã viết lại vì câu gốc ngắn và giống nhau.
"""

import json
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPLITS = {"test": "testV2.jsonl", "dev": "devV2.jsonl"}
NEEDED = ("id", "split", "category", "question", "mustHave", "answer", "expectRefusal", "asOf")
MAX_PER_SCHOLARSHIP = 3
NEAR_DUP = 0.7
NO_DEADLINE = re.compile(r"chưa có hạn (?:nộp )?đã kiểm")


def read_lines(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def show_day(iso: str) -> str:
    return f"{iso[8:10]}/{iso[5:7]}/{iso[:4]}"


def matches(row: dict, wanted: dict) -> bool:
    """Bậc "Any" là mọi bậc nên khớp bậc nào cũng đúng."""
    degrees = [part.strip() for part in re.split(r"[,;/|]", row["degree"] or "") if part.strip()]
    day = (row["deadline"] or "")[:10]
    titles = wanted.get("titleContains", [])
    rules = {
        "country": lambda v: row["country"] == v,
        "state": lambda v: row["state"] == v,
        "degree": lambda v: v in degrees or "Any" in degrees,
        "deadlineBefore": lambda v: bool(day) and day <= v,
        "deadlineAfter": lambda v: bool(day) and day >= v,
        "titleContains": lambda _: any(
            part.lower() in row["title"].lower() for part in ([titles] if isinstance(titles, str) else titles)
        ),
        "currency": lambda v: row["currency"] == v,
        "amountAtLeast": lambda v: bool(row["amount"]) and float(row["amount"]) >= v,
        "minIeltsAtMost": lambda v: row["min_ielts"] is not None and float(row["min_ielts"]) <= v,
        "minIeltsRecorded": lambda v: (row["min_ielts"] is not None) == v,
        "minGpaRecorded": lambda v: (row["min_gpa"] is not None) == v,
    }
    return all(rules[name](value) for name, value in wanted.items())


def same_value(stored, expected) -> bool:
    try:
        return float(stored) == float(expected)
    except (TypeError, ValueError):
        return str(stored)[:10] == str(expected)[:10]


def tokens(text: str) -> set[str]:
    plain = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return set(re.findall(r"[a-z0-9]+", "".join(c for c in plain if unicodedata.category(c) != "Mn")))


def near_duplicate(left: str, right: str) -> bool:
    a, b = tokens(left), tokens(right)
    return len(a & b) / max(1, len(a | b)) >= NEAR_DUP


def check_item(item: dict, rows: dict[str, dict]) -> list[str]:
    missing = [name for name in NEEDED if name not in item]
    if missing:
        return [f"thiếu trường {missing}"]
    unknown = [key for key in item["scholarshipIds"] if key not in rows]
    if unknown:
        return [f"id lạ {unknown}"]

    errors = []
    if item["category"] == "listQuery":
        found = {key for key, row in rows.items() if matches(row, item["filter"])}
        if found != set(item["scholarshipIds"]):
            errors.append(f"lọc lại ra {len(found)} học bổng, đáp án ghi {len(item['scholarshipIds'])}")
    for fact in item.get("facts", []):
        stored = rows[fact["scholarshipId"]].get(fact["field"])
        if not same_value(stored, fact["value"]):
            errors.append(f"{fact['field']} trong dữ liệu là {stored}, đáp án ghi {fact['value']}")
    if item["category"] != "handbook":
        known = " ".join(rows[key]["key_info"] or "" for key in item["scholarshipIds"])
        known += " ".join(
            show_day(rows[key]["deadline"]) for key in item["scholarshipIds"] if rows[key]["deadline"]
        )
        days = re.findall(r"\d{2}/\d{2}/\d{4}", " ".join(item["mustHave"]))
        errors += [f"ngày {day} không có trong dữ liệu" for day in days if day not in known]
        # Nhãn mới có thể điền hạn cho học bổng trước đây để trống: đáp án "chưa có hạn" khi đó thành sai
        if len(item["scholarshipIds"]) == 1 and NO_DEADLINE.search(" ".join(item["mustHave"])):
            if day := rows[item["scholarshipIds"][0]]["deadline"]:
                errors.append(f"đáp án ghi chưa có hạn, dữ liệu đã có hạn {show_day(day)}")
    return errors


def check_sets(items: list[dict], old: list[str]) -> list[str]:
    errors, per, splits = [], Counter(), {}
    for item in items:
        if item["category"] == "listQuery":
            continue
        for key in item["scholarshipIds"]:
            per[key] += 1
            splits.setdefault(key, set()).add(item["split"])
    errors += [f"học bổng {key} có {count} câu" for key, count in per.items() if count > MAX_PER_SCHOLARSHIP]
    errors += [f"học bổng {key} nằm ở cả hai bộ" for key, where in splits.items() if len(where) > 1]

    # Cùng bộ, cùng kiểu câu nhưng khác học bổng thì không tính là trùng
    for index, item in enumerate(items):
        question = item.get("rewritten") or item["question"]
        for other in items[:index]:
            same = other["split"] != item["split"] or other["scholarshipIds"] == item["scholarshipIds"]
            if same and near_duplicate(question, other.get("rewritten") or other["question"]):
                errors.append(f"{item['id']} gần trùng {other['id']}")
        errors += [
            f"{item['id']} gần trùng goldset cũ: {text}" for text in old if near_duplicate(question, text)
        ]
    return errors


def main() -> int:
    facts = json.loads((HERE / "v2Facts.json").read_text(encoding="utf-8"))
    rows = {row["fullId"]: row for row in facts["scholarships"]}
    items = [item for name in SPLITS.values() for item in read_lines(HERE / name)]
    old = [item["question"] for item in read_lines(HERE / "goldset.jsonl") if not item["history"]]
    errors = [f"{item['id']}: {error}" for item in items for error in check_item(item, rows)]
    errors += check_sets(items, old)
    for split in SPLITS:
        chosen = [item for item in items if item["split"] == split]
        print(split, len(chosen), dict(Counter(item["category"] for item in chosen)))
    print("\n".join(errors) or "Không có lỗi")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
