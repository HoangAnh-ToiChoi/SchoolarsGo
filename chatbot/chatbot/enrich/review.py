"""Bảng duyệt Excel: mỗi dòng một giá trị cho người xem lại. Máy chỉ gợi ý, cột Duyệt luôn để trống."""

import json
import re
from datetime import date, datetime
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

from chatbot.enrich.check import dates_in
from chatbot.enrich.grade import values_of

VERDICTS = ("Đúng", "Sai", "Không chắc")
HEADERS = {
    "Mức": 7, "Học bổng": 34, "Mục cần duyệt": 20, "Máy gợi ý": 34, "Đáp án đọc tay": 30, "Lệch?": 9,
    "Câu trích": 50, "Link nguồn": 34, "Duyệt": 13, "Sửa thành": 26, "Ghi chú": 28, "Khóa": 12,
}  # fmt: skip
NONE = "(không tìm thấy)"
LABELS = {
    "deadlines": "Hạn nộp",
    "open": "Còn hạn không",
    "eligibleForVietnam": "Người Việt nộp được không",
    "cycle": "Kỳ tuyển",
    "applicationUrl": "Link nộp đơn",
}
GUIDE = (
    "Cột Duyệt nói về cột Máy gợi ý: Đúng / Sai / Không chắc.",
    "Chọn Sai thì ghi giá trị đúng vào cột Sửa thành. Ngày viết dạng ngày/tháng/năm, ví dụ 31/01/2027.",
    f"Máy ghi {NONE} mà trang cũng không có thì chọn Đúng.",
    "Dòng có chữ LỆCH: máy và đáp án đọc tay khác nhau, cần xem kỹ. Đáp án đọc tay cũng có thể sai.",
    "Còn hạn không: tính bằng code từ các ngày hạn nộp, không phải model trả lời.",
    "Không xóa dòng, không sửa cột Khóa.",
)


def show_date(value: str) -> str:
    return date.fromisoformat(value).strftime("%d/%m/%Y")


def open_status(dates: set[str], today: date) -> str:
    if not dates:
        return "Chưa rõ (không có ngày hạn)"
    return "Còn hạn" if max(dates) >= today.isoformat() else "Đã hết hạn"


def show(name: str, value) -> str:
    if value is None or value == "":
        return NONE
    return {True: "Có", False: "Không"}[value] if name == "eligibleForVietnam" else str(value)


def proof_of(data: dict, name: str, day: str = "") -> tuple[str, str]:
    """Câu trích (ưu tiên câu có đúng ngày đang duyệt) và link trang của nó."""
    items = data["evidence"].get(name, [])
    exact = [item for item in items if day and date.fromisoformat(day) in dates_in(item["quote"])]
    best = next(iter(exact or items), None)
    return (best["quote"], best["url"]) if best else ("", "")


def review_rows(results: list[dict], answers: dict, sources: dict[str, str], today: date) -> list[dict]:
    rows = []
    for result in results:
        short, kept = result["scholarshipId"][:8], result["kept"]
        answer = answers.get(short)

        def add(name, value, shown, expected, differs, proof, short=short, title=result["title"]):
            quote, url = proof
            rows.append({
                "Học bổng": title, "Mục cần duyệt": LABELS[name], "Máy gợi ý": shown,
                "Đáp án đọc tay": expected, "Lệch?": "LỆCH" if differs else "", "Câu trích": quote,
                "Link nguồn": url or sources.get(short, ""), "Khóa": f"{short}|{name}|{value}",
            })  # fmt: skip

        found = values_of("deadlines", kept["deadlines"])
        gold = values_of("deadlines", answer["deadlines"]) if answer else set()
        for day in sorted(found | gold) or [""]:
            note = "; ".join(d["appliesTo"] for d in kept["deadlines"] if d["date"] == day and d["appliesTo"])
            mine = (show_date(day) + (f" — {note}" if note else "")) if day in found else NONE
            theirs = show_date(day) if day in gold else NONE
            proof = proof_of(kept, "deadlines", day) if day in found else ("", "")
            differs = bool(answer) and (day in found) != (day in gold)
            add("deadlines", day, mine, theirs if answer else "", differs, proof)
        mine, theirs = open_status(found, today), open_status(gold, today) if answer else ""
        add("open", mine, mine, theirs, bool(answer) and mine != theirs, proof_of(kept, "deadlines"))
        for name in ("eligibleForVietnam", "cycle", "applicationUrl"):
            value, expected = kept[name], answer[name] if answer else None
            # Nguồn mâu thuẫn nên đáp án không chốt: để người duyệt quyết, không coi là lệch
            unsettled = bool(answer) and name in answer.get("skip", [])
            differs = bool(answer) and not unsettled and values_of(name, value) != values_of(name, expected)
            theirs = (
                "" if not answer else "(chưa chốt, nguồn không rõ)" if unsettled else show(name, expected)
            )
            add(name, value, show(name, value), theirs, differs, proof_of(kept, name))
    order = list(LABELS.values())
    # Rủi ro cao lên đầu: chỗ lệch, rồi hạn nộp và còn hạn, rồi các mục khác
    for row in rows:
        urgent = row["Mục cần duyệt"] in order[:2]
        row["Mức"] = 1 if row["Lệch?"] else 2 if urgent else 3
    return sorted(rows, key=lambda row: (row["Mức"], order.index(row["Mục cần duyệt"]), row["Học bổng"]))


def write_sheet(rows: list[dict], path: Path) -> None:
    if path.exists():
        raise SystemExit(f"{path} đã có, có thể đang chứa phần bạn đã duyệt: đặt tên khác")
    book = Workbook()
    sheet = book.active
    sheet.title = "Duyệt"
    sheet.append(list(HEADERS))
    for row in rows:
        sheet.append([None] * len(HEADERS))
        for column, name in enumerate(HEADERS, start=1):
            cell = sheet.cell(sheet.max_row, column)
            cell.value = row.get(name)
            if isinstance(cell.value, str):
                # Chữ lấy từ web: không bao giờ để Excel hiểu là công thức
                cell.data_type = "s"
            cell.alignment = Alignment(wrap_text=True, vertical="top")
            if name == "Link nguồn" and re.match(r"https?://", str(cell.value)):
                cell.hyperlink, cell.style = cell.value, "Hyperlink"
                cell.alignment = Alignment(wrap_text=True, vertical="top")
            if name in ("Duyệt", "Sửa thành", "Ghi chú"):
                cell.fill = PatternFill("solid", fgColor="FFF9DB")
            if row["Lệch?"] and name == "Lệch?":
                cell.font, cell.fill = Font(bold=True), PatternFill("solid", fgColor="FFD6D6")
    letters = {name: sheet.cell(1, column).column_letter for column, name in enumerate(HEADERS, start=1)}
    for name, width in HEADERS.items():
        sheet.column_dimensions[letters[name]].width = width
        head = sheet[f"{letters[name]}1"]
        head.font, head.fill = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor="4F46E5")
    sheet.column_dimensions[letters["Khóa"]].hidden = True
    sheet.freeze_panes, sheet.auto_filter.ref = "D2", sheet.dimensions
    choices = DataValidation(type="list", formula1=f'"{",".join(VERDICTS)}"', allow_blank=True)
    choices.showErrorMessage, choices.error = True, "Chọn Đúng, Sai hoặc Không chắc"
    sheet.add_data_validation(choices)
    choices.add(f"{letters['Duyệt']}2:{letters['Duyệt']}{len(rows) + 1}")
    guide = book.create_sheet("Hướng dẫn")
    guide.column_dimensions["A"].width = 110
    for line in GUIDE:
        guide.append([line])
    book.save(path)


def read_fix(name: str, value) -> str | None:
    """Giá trị ở cột Sửa thành. Ngày phải đọc được chắc chắn, không đoán."""
    if isinstance(value, datetime):
        return value.date().isoformat()
    text = str(value or "").strip()
    if name != "deadlines" or not text or text == NONE:
        return text or None
    return datetime.strptime(text, "%d/%m/%Y").date().isoformat()


def sheet_rows(path: Path) -> list[dict]:
    lines = load_workbook(path)["Duyệt"].iter_rows(values_only=True)
    names = list(next(lines))
    if set(HEADERS) - set(names):
        raise SystemExit(f"thiếu cột {sorted(set(HEADERS) - set(names))}")
    return [dict(zip(names, line, strict=False)) for line in lines]


def page_rows(path: Path) -> list[dict]:
    """File JSON do nút Tải kết quả của trang HTML tạo ra."""
    rows = json.loads(path.read_text(encoding="utf-8"))
    needed = {"Khóa", "Duyệt", "Sửa thành", "Ghi chú"}
    if not isinstance(rows, list) or any(not isinstance(row, dict) or needed - set(row) for row in rows):
        raise SystemExit("file JSON không phải kết quả tải từ trang duyệt")
    return rows


def read_review(path: Path) -> tuple[list[dict], list[str]]:
    """Trả (quyết định đã điền, lỗi cần sửa). Dòng chưa duyệt thì không có trong quyết định."""
    decisions, problems = [], []
    for number, row in enumerate(page_rows(path) if path.suffix == ".json" else sheet_rows(path), start=2):
        verdict = str(row["Duyệt"] or "").strip()
        parts = str(row["Khóa"] or "").split("|", 2)
        if not verdict:
            continue
        if verdict not in VERDICTS or len(parts) != 3 or parts[1] not in LABELS:
            problems.append(f"dòng {number}: cột Duyệt hoặc Khóa không hợp lệ")
            continue
        try:
            fix = read_fix(parts[1], row["Sửa thành"])
        except ValueError:
            problems.append(f"dòng {number}: ngày ở cột Sửa thành phải dạng ngày/tháng/năm")
            continue
        if verdict == "Sai" and not fix:
            problems.append(f"dòng {number}: chọn Sai thì cần ghi cột Sửa thành")
            continue
        decisions.append({
            "scholarshipId": parts[0], "field": parts[1], "suggested": parts[2], "verdict": verdict,
            "fix": fix if verdict == "Sai" else None, "note": str(row["Ghi chú"] or "").strip(),
        })  # fmt: skip
    return decisions, problems
