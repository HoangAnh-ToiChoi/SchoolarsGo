"""Kiểm goldset với dữ liệu xuất thật trong .data/ (chạy tay, KHÔNG chạy trong CI vì CI không có .data/).

    uv run python eval/checkGoldset.py

Lỗi (thoát mã 1):
- id học bổng / chunk không có trong dữ liệu; học bổng đáp án đã đóng ngày asOf
- `facts` sai với dữ liệu hoặc không có trong `answer`; `facts` dùng hạn đang mâu thuẫn
- danh sách của `listQuery` khác kết quả tính lại; `absentTerms` lại có trong dữ liệu
- học bổng có hạn mâu thuẫn nằm trong đáp án mà không ở `ignoreIds`
- một học bổng quá 3 câu (không tính câu danh sách); cùng học bổng ở cả dev và test
Cảnh báo (chỉ in): câu gần trùng nhau, câu trùng nhiều chữ liên tiếp với chunk,
học bổng nghi trùng có hạn khác nhau, hạn mâu thuẫn giữa cột và tóm tắt.
"""

import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / ".data"
GOLDSET = HERE / "goldset.jsonl"
MAX_PER_SCHOLARSHIP = 3
NEAR_DUP_JACCARD = 0.7
CHUNK_NGRAM = 8
TITLE_DUP_OVERLAP = 0.6
# Chữ chung của tên học bổng, bỏ đi khi so tên nghi trùng
TITLE_STOPWORDS = set(
    "scholarship scholarships university fully funded for international students of the in and at program "
    "programme 2025 2026 2027 2028 s".split()
)
COVERAGE_WORDS = {"Full": "toàn phần", "Partial": "bán phần", "Tuition": "học phí"}
MONTHS = {m: i for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
     "november", "december"], start=1)}  # fmt: skip
DATE_TEXT = re.compile(r"(\d{1,2})\s+(" + "|".join(MONTHS) + r")\s+(\d{4})", re.IGNORECASE)
MONTH_NAMES = "|".join(MONTHS)
MONTH_YEAR = re.compile(rf"({MONTH_NAMES})(?:\s*-\s*(?:{MONTH_NAMES}))?\s+(\d{{4}})", re.IGNORECASE)


def normalize(text: str) -> list[str]:
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    return re.findall(r"[a-z0-9]+", text)


def is_open(row: dict, today: date) -> bool:
    return row["is_active"] and (row["deadline"] is None or date.fromisoformat(row["deadline"][:10]) >= today)


def value_of(row: dict, field: str, today: date):
    if field == "open":
        return is_open(row, today)
    if field == "daysLeft":
        return (date.fromisoformat(row["deadline"][:10]) - today).days
    value = row.get(field)
    if field == "deadline" and value:
        return value[:10]
    return value or None


def answer_forms(field: str, value) -> list[str]:
    if value is None or field in ("open", "degree", "amount", "eligibility"):
        return []
    if field == "deadline":
        return [date.fromisoformat(value).strftime("%d/%m/%Y")]
    if field == "coverage":
        return [COVERAGE_WORDS.get(value, value).lower()]
    if isinstance(value, float | int) and field != "daysLeft":
        return [f"{value:.1f}", f"{value:g}"]
    return [str(value)]


def list_matches(rows: dict, query: dict, today: date) -> set[str]:
    found = set()
    for row in rows.values():
        if not is_open(row, today):
            continue
        deadline = row["deadline"][:10] if row["deadline"] else None
        checks = [
            "country" not in query or (row["country"] or "").lower() == query["country"].lower(),
            "degree" not in query or row["degree"] == query["degree"],
            "coverage" not in query or row["coverage"] == query["coverage"],
            "deadlineFrom" not in query or (deadline is not None and deadline >= query["deadlineFrom"]),
            "deadlineTo" not in query or (deadline is not None and deadline <= query["deadlineTo"]),
            "maxIelts" not in query or row["min_ielts"] is None or row["min_ielts"] <= query["maxIelts"],
            "maxGpa" not in query or row["min_gpa"] is None or row["min_gpa"] <= query["maxGpa"],
            not query.get("hasDeadline") or deadline is not None,
            not query.get("hasIelts") or row["min_ielts"] is not None,
        ]
        if all(checks):
            found.add(row["id"])
    return found


def deadline_conflicts(rows: dict) -> dict[str, str]:
    """Học bổng có cột hạn không khớp ngày / tháng hạn nêu trong câu có chữ 'deadline' của tóm tắt."""
    conflicts = {}
    for row in rows.values():
        if not row["deadline"] or not row.get("summary"):
            continue
        column = date.fromisoformat(row["deadline"][:10])
        # Tóm tắt có thể nêu nhiều mốc (hạn trường, hạn học bổng): chỉ mâu thuẫn khi không mốc nào khớp cột
        matched, mismatch = False, None
        for sentence in re.split(r"(?<=[.!?])\s+", row["summary"]):
            if "deadline" not in sentence.lower():
                continue
            days = {date(int(y), MONTHS[m.lower()], int(d)) for d, m, y in DATE_TEXT.findall(sentence)}
            months = {(MONTHS[m.lower()], int(y)) for m, y in MONTH_YEAR.findall(sentence)}
            ranges = re.findall(
                r"(" + "|".join(MONTHS) + r")\s*-\s*(" + "|".join(MONTHS) + r")\s+(\d{4})", sentence, re.I
            )
            in_range = any(
                MONTHS[a.lower()] <= column.month <= MONTHS[b.lower()] and int(y) == column.year
                for a, b, y in ranges
            )
            if not (days or months):
                continue
            if column in days or (column.month, column.year) in months or in_range:
                matched = True
            else:
                mismatch = sentence.strip()[:160]
        if mismatch and not matched:
            conflicts[row["id"]] = f"cột {column:%d/%m/%Y} ≠ tóm tắt: {mismatch}"
    return conflicts


def title_duplicates(rows: dict, today: date) -> list[tuple[str, str]]:
    open_rows = [r for r in rows.values() if is_open(r, today)]
    pairs = []
    for i, a in enumerate(open_rows):
        for b in open_rows[i + 1 :]:
            ta, tb = (set(normalize(r["title"])) - TITLE_STOPWORDS for r in (a, b))
            small = min(len(ta), len(tb))
            if small >= 2 and len(ta & tb) / small >= TITLE_DUP_OVERLAP and a["deadline"] != b["deadline"]:
                pairs.append((a["id"], b["id"]))
    return pairs


def main() -> int:
    rows = {r["id"]: r for r in map(json.loads, (DATA / "scholarships.jsonl").read_text().splitlines())}
    chunks = pd.read_parquet(DATA / "chunks.parquet")
    chunk_text = dict(zip(chunks.chunkId, chunks.text, strict=True))
    items = [json.loads(line) for line in GOLDSET.read_text(encoding="utf-8").splitlines() if line.strip()]
    errors, warnings = [], []
    conflicts = deadline_conflicts(rows)
    per_scholarship, split_of = Counter(), defaultdict(set)

    for it in items:
        tag, today = it["id"], date.fromisoformat(it["asOf"])
        ignore = set(it.get("ignoreIds", []))
        for sid in it["scholarshipIds"] + list(ignore):
            if sid not in rows:
                errors.append(f"{tag}: không có học bổng {sid}")
        for sid in it["scholarshipIds"]:
            if sid in rows and not is_open(rows[sid], today):
                errors.append(f"{tag}: học bổng đáp án {sid} đã đóng ngày {it['asOf']}")
            if sid in conflicts:
                errors.append(f"{tag}: {sid} có hạn mâu thuẫn, phải bỏ khỏi đáp án ({conflicts[sid]})")
            if it["kind"] != "list":
                per_scholarship[sid] += 1
                split_of[sid].add(it["split"])
        for cid in it["chunkIds"]:
            if cid not in chunk_text:
                errors.append(f"{tag}: không có chunk {cid}")
        for fact in it.get("facts", []):
            row = rows.get(fact["scholarshipId"])
            if row is None:
                errors.append(f"{tag}: facts trỏ tới id lạ {fact['scholarshipId']}")
                continue
            if fact["field"] in ("deadline", "daysLeft") and row["id"] in conflicts:
                errors.append(f"{tag}: facts dùng hạn của {row['id']}, hạn này mâu thuẫn với tóm tắt")
            actual = value_of(row, fact["field"], today)
            if actual != fact["value"]:
                errors.append(f"{tag}: {fact['field']} = {actual!r}, goldset ghi {fact['value']!r}")
            forms = answer_forms(fact["field"], fact["value"])
            if forms and not any(f in it["answer"].lower() for f in forms):
                errors.append(f"{tag}: đáp án không chứa {fact['field']} {forms[0]}")
        if "listQuery" in it:
            expected = list_matches(rows, it["listQuery"], today) - ignore
            if expected != set(it["scholarshipIds"]):
                got = sorted(it["scholarshipIds"])
                errors.append(f"{tag}: danh sách tính lại {sorted(expected)} ≠ goldset {got}")
        for term in it.get("absentTerms", []):
            if any(term.lower() in json.dumps(r, ensure_ascii=False).lower() for r in rows.values()):
                errors.append(f"{tag}: '{term}' có trong dữ liệu, không phải câu không có dữ liệu")
        words = normalize(it["question"])
        grams = {" ".join(words[i : i + CHUNK_NGRAM]) for i in range(len(words) - CHUNK_NGRAM + 1)}
        for cid in it["chunkIds"]:
            text = " ".join(normalize(chunk_text.get(cid, "")))
            if any(g in text for g in grams):
                warnings.append(f"{tag}: câu hỏi trùng ≥ {CHUNK_NGRAM} chữ liên tiếp với {cid}")

    for sid, count in per_scholarship.items():
        if count > MAX_PER_SCHOLARSHIP:
            errors.append(f"{sid}: {count} câu (tối đa {MAX_PER_SCHOLARSHIP}, không tính câu danh sách)")
        if len(split_of[sid]) > 1:
            errors.append(f"{sid}: xuất hiện ở cả dev và test")
    token_sets = [(it["id"], set(normalize(it["question"]))) for it in items]
    for i, (a, ta) in enumerate(token_sets):
        for b, tb in token_sets[i + 1 :]:
            if ta and tb and len(ta & tb) / len(ta | tb) >= NEAR_DUP_JACCARD:
                warnings.append(f"{a} ~ {b}: câu hỏi gần trùng")
    for a, b in title_duplicates(rows, date.fromisoformat(items[0]["asOf"])):
        pair = f"{rows[a]['title'][:60]} / {rows[b]['title'][:60]}"
        warnings.append(f"nghi trùng học bổng, hạn khác nhau: {pair}")
    for sid, why in sorted(conflicts.items()):
        warnings.append(f"hạn mâu thuẫn {rows[sid]['title'][:60]} ({sid}): {why}")

    print(f"{len(items)} câu, {len(errors)} lỗi, {len(warnings)} cảnh báo")
    for line in errors:
        print("LỖI  ", line)
    for line in warnings:
        print("CẢNH BÁO", line)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
