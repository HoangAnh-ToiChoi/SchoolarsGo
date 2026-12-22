"""Ghép quyết định của người duyệt vào kết quả trích → bản ghi v2. Chỉ giữ trường người duyệt đã xem."""

from collections import Counter

# "Còn hạn không" không lưu: tính lại từ hạn nộp mỗi khi dùng, lưu thì hôm sau đã có thể sai
STORED = ("deadlines", "eligibleForVietnam", "cycle", "applicationUrl")
EVERYONE = ("", "all")
YES_NO = {"true": True, "có": True, "false": False, "không": False}


def parse(field: str, text: str | None):
    if text in (None, "", "None"):
        return None
    if field == "eligibleForVietnam":
        if text.strip().lower() not in YES_NO:
            raise ValueError(f"{text!r} không phải Có / Không")
        return YES_NO[text.strip().lower()]
    return text


def approved_deadline(day: str, extracted: list[dict]) -> dict:
    """Hạn chỉ của một khoa / trường thì giữ phạm vi, để không bị đọc thành hạn chung của học bổng."""
    scope = next((item["appliesTo"] for item in extracted if item["date"] == day), "")
    return {"date": day, "appliesTo": "" if scope in EVERYONE else scope, "general": scope in EVERYONE}


def approve(results: list[dict], decisions: list[dict], notes: dict, reviewed_at: str) -> list[dict]:
    """`notes[id][trường]`: {note, sourceUrl} ghi lại quyết định có nguồn trái chiều."""
    records = []
    for result in results:
        short, kept = result["scholarshipId"][:8], result["kept"]
        fields = {}
        for name in STORED:
            mine = [item for item in decisions if (item["scholarshipId"], item["field"]) == (short, name)]
            if not mine:
                continue
            unsure = any(item["verdict"] == "Không chắc" for item in mine)
            sources = list(dict.fromkeys(item["url"] for item in kept["evidence"].get(name, [])))
            entry = {"status": "unsure" if unsure else "approved", "value": None, "sources": sources}
            values = [
                parse(name, item["fix"] if item["verdict"] == "Sai" else item["suggested"]) for item in mine
            ]
            if name == "deadlines" and not unsure:
                entry["value"] = [approved_deadline(day, kept["deadlines"]) for day in values if day]
            elif not unsure:
                entry["value"] = values[0]
            note = notes.get(short, {}).get(name)
            if note:
                entry["note"] = note["note"]
                entry["sources"] = list(dict.fromkeys([note["sourceUrl"], *sources]))
            fields[name] = entry
        records.append(
            {"scholarshipId": result["scholarshipId"], "title": result["title"], "reviewedAt": reviewed_at}
            | {"fields": fields}
        )
    return records


def label_score(decisions: list[dict]) -> dict[str, dict[str, int]]:
    """Điểm theo nhãn người duyệt. Ô máy để trống đếm riêng: duyệt "Đúng" ở đó không phải một giá trị đúng."""
    table = {}
    for name in (*STORED, "open"):
        mine = [item for item in decisions if item["field"] == name]
        filled = Counter(item["verdict"] for item in mine if item["suggested"] not in ("", "None"))
        blank = Counter(item["verdict"] for item in mine if item["suggested"] in ("", "None"))
        table[name] = {
            "correct": filled["Đúng"],
            "wrong": filled["Sai"],
            "unsure": filled["Không chắc"],
            "blankAccepted": blank["Đúng"],
            "blankRejected": blank["Sai"],
            "blankUnsure": blank["Không chắc"],
        }
    return table
