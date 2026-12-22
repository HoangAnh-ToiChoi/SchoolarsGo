"""Chấm kết quả trích với đáp án đọc tay, theo từng giá trị: đúng / sai / bỏ sót."""

import re

from chatbot.enrich.record import Extracted

GRADED = (
    "degrees", "deadlines", "deadlineStatus", "eligibleForVietnam", "minIelts", "minGpa", "amounts", "cycle",
    "applicationUrl",
)  # fmt: skip


def years(cycle: str) -> tuple[int, ...]:
    """ "2026-27", "2026/2027" → (2026, 2027)."""
    found = [int(first) for first in re.findall(r"20\d\d", cycle)]
    short = re.search(r"20(\d\d)\s?[-–/]\s?(\d\d)\b(?!\d)", cycle)
    return tuple(sorted({*found, *([2000 + int(short.group(2))] if short else [])}))


def values_of(name: str, value) -> set:
    if value in (None, []):
        return set()
    if name == "deadlines":
        return {item if isinstance(item, str) else str(item["date"]) for item in value}
    if name in ("minIelts", "minGpa"):
        return {item["value"] for item in value}
    if name == "amounts":
        return {(item["value"], item["unit"].upper()) for item in value}
    if name == "degrees":
        return set(value)
    if name == "cycle":
        return {years(value)} - {()}
    if name == "applicationUrl":
        return {re.sub(r"^https?://", "", value).rstrip("/")}
    return {value}


def grade(record: Extracted, answer: dict) -> dict[str, dict[str, int]]:
    """`skip`: trường không chấm. `optional`: giá trị khai trước là không tính đúng hay sai."""
    data, result = record.model_dump(mode="json"), {}
    for name in GRADED:
        if name in answer.get("skip", []):
            continue
        given, gold = values_of(name, data[name]), values_of(name, answer[name])
        optional = answer.get("optional", {}).get(name, [])
        if name in ("cycle", "applicationUrl", "eligibleForVietnam", "deadlineStatus"):
            ignored = {item for value in optional for item in values_of(name, value)}
        else:
            ignored = values_of(name, optional)
        given -= ignored - gold
        result[name] = {"correct": len(given & gold), "wrong": len(given - gold), "missed": len(gold - given)}
    return result


def total(rows: list[dict[str, dict[str, int]]]) -> dict[str, dict]:
    """Độ chính xác = đúng / (đúng + sai); độ phủ = đúng / (đúng + bỏ sót). Mẫu số 0 thì để None."""
    names = [*GRADED, "all"]
    table = {}
    for name in names:
        cells = [cell for row in rows for key, cell in row.items() if name in ("all", key)]
        counts = {key: sum(cell[key] for cell in cells) for key in ("correct", "wrong", "missed")}
        given, gold = counts["correct"] + counts["wrong"], counts["correct"] + counts["missed"]
        table[name] = {
            **counts,
            "precision": counts["correct"] / given if given else None,
            "coverage": counts["correct"] / gold if gold else None,
        }
    return table
