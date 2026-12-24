"""Xuất sự kiện của bản dữ liệu v2 để soạn bộ câu hỏi: `python eval/exportFacts.py`.

Chỉ có cột sự kiện và khối "Thông tin chính" do code dựng (đúng chữ chatbot đọc), không có đoạn mô tả lấy từ
trang nguồn, nên file kết quả commit được. Cột deadlines có cả hạn nộp đơn vào trường (kind "admission"), khối
Thông tin chính thường không có: thiếu nó thì factSweep tính câu nêu đúng hạn trường là sai.
"""

import json
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot.data.chunk import key_info_text  # noqa: E402
from chatbot.data.open_filter import is_open, vn_today  # noqa: E402
from chatbot.schemas.data import ScholarshipRow  # noqa: E402

ROOT = HERE.parent
FIELDS = (
    "title", "provider", "country", "university", "degree", "intake", "language", "amount", "currency",
    "coverage", "min_gpa", "min_ielts", "deadline", "deadlines", "application_url", "source_url",
    "public_url", "is_active",
)  # fmt: skip
HEADING = re.compile(r"^(#{1,3})\s+(.+?)\s*$", re.MULTILINE)


def state_of(row: ScholarshipRow, today: date) -> str:
    if not is_open(row, today):
        return "closed"
    return "open" if row.deadline else "noDeadline"


def fact_of(row: ScholarshipRow, old_ids: set[str], today: date) -> dict:
    values = row.model_dump(mode="json", include=set(FIELDS))
    return {
        "id": row.id[:8],
        "fullId": row.id,
        **{name: values[name] for name in FIELDS},
        "deadline": values["deadline"] and values["deadline"][:10],
        "key_info": key_info_text(row, row.title),
        "state": state_of(row, today),
        "isNew": row.id not in old_ids,
    }


def handbook_titles(folder: Path) -> list[dict]:
    pages = []
    for path in sorted(folder.glob("*.md")):
        found = HEADING.findall(path.read_text(encoding="utf-8"))
        title = next(text for marks, text in found if marks == "#")
        pages.append(
            {"id": path.stem, "title": title, "sections": [text for marks, text in found if marks != "#"]}
        )
    return pages


def main() -> None:
    today = vn_today()
    lines = (ROOT / ".data/v2/scholarships.jsonl").read_text(encoding="utf-8").splitlines()
    rows = sorted((ScholarshipRow(**json.loads(line)) for line in lines), key=lambda row: row.id)
    old = json.loads((ROOT / ".data/versions/v1.json").read_text(encoding="utf-8"))["scholarships"]
    report = json.loads((ROOT / ".data/v2/prepare.report.json").read_text(encoding="utf-8"))
    facts = [fact_of(row, {item["id"] for item in old}, today) for row in rows]
    if len({fact["id"] for fact in facts}) != len(facts):
        raise SystemExit("trùng 8 ký tự đầu của mã học bổng")
    closed = {fact["fullId"] for fact in facts if fact["state"] == "closed"}
    if report["total"] != len(facts) or closed != set(report["closedIds"]):
        raise SystemExit(
            "scholarships.jsonl và prepare.report.json không cùng một lần dựng, hoặc đã sang ngày khác"
        )
    counts = Counter(fact["state"] for fact in facts)
    data = {
        "asOf": today.isoformat(),
        "counts": {"total": len(facts), **counts, "isNew": sum(fact["isNew"] for fact in facts)},
        "scholarships": facts,
        "handbook": handbook_titles(ROOT / "handbook"),
    }
    out = HERE / "v2Facts.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{out.name}: {data['counts']} · {len(data['handbook'])} bài cẩm nang")


if __name__ == "__main__":
    main()
