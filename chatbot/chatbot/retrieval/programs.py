"""programsOf: chương trình học đã trích từ trang trường, cho nhánh SQL.

Mỗi trang nguồn thành một tài liệu, để thẻ nguồn dẫn đúng trang. Trang còn giá trị chưa duyệt thì tiêu đề thẻ
mở đầu bằng "[Chưa kiểm chứng]": Express chỉ chuyển các trường cố định của thẻ nguồn, tiêu đề dài bị cắt cuối.
"""

import re
from collections.abc import Callable
from datetime import date

import psycopg

from chatbot.data.key_info import DEGREES
from chatbot.data.open_filter import OPEN_SQL
from chatbot.schemas.chat import Doc, Understanding

UNVERIFIED = "[Chưa kiểm chứng]"
INCOMPLETE = (
    "Danh sách dưới đây CHƯA ĐẦY ĐỦ: trường còn chương trình khác không ghi ở đây. "
    "Khi liệt kê, phải nói đây chỉ là một phần và mời xem đủ ở trang nguồn; "
    "không kết luận trường không có một chương trình vì không thấy ở đây."
)
MAX_PAGES = 3
MAX_PROGRAMS = 8
ASKS = re.compile(
    r"học phí|\bngành\b|khóa học|khoá học|chương trình (học|đào tạo|cử nhân|thạc sĩ|tiến sĩ|nào)|"
    r"\btuition\b|\bmajors?\b|\bcourses?\b|\b(degree|study|master'?s?|phd) program(me)?s?\b",
    re.IGNORECASE,
)
WORD = re.compile(r"[^\W_]{3,}")
# Chữ có trong tên hầu hết chương trình: không giúp chọn chương trình được hỏi
COMMON = frozenset(
    "master masters bachelor doctor msc bsc phd mba arts program programme and for the with".split()
)
PERIODS = {
    "year": "mỗi năm", "semester": "mỗi học kỳ", "total": "toàn khóa", "credit": "mỗi tín chỉ",
    "month": "mỗi tháng",
}  # fmt: skip
COLUMNS = (
    "scholarship_id", "university", "program_name", "degree", "tuition", "currency", "tuition_period",
    "intake", "min_ielts", "min_gpa", "gpa_scale", "deadline", "requirements", "source_url", "crawled_at",
    "needs_review", "page_partial",
)  # fmt: skip


def asks_programs(understanding: Understanding) -> bool:
    return bool(ASKS.search(f"{understanding.rewrittenVi} {understanding.queryEn}"))


def programs_query(ids: list[str], today: date) -> tuple[str, list]:
    # Truy vấn con: cột deadline có ở cả hai bảng, luật còn mở chỉ xét hạn của học bổng
    is_open = f"SELECT id FROM scholarships WHERE id::text = ANY(%s) AND {OPEN_SQL}"
    where = f"rejected_at IS NULL AND scholarship_id IN ({is_open})"
    sql = f"SELECT {', '.join(COLUMNS)} FROM programs WHERE {where} ORDER BY needs_review, program_name, id"
    return sql, [ids, today]


def _number(value) -> str:
    return f"{value:,.2f}".rstrip("0").rstrip(".")


def _deadline(row: dict, today: date) -> str | None:
    if not row["deadline"]:
        return None
    day = row["deadline"].date()
    return f"{day:%d/%m/%Y}{' (đã qua)' if day < today else ''}"


def program_text(row: dict, today: date) -> str:
    tuition = gpa = None
    if row["tuition"] is not None:
        tuition = (
            f"{_number(row['tuition'])} {row['currency']} {PERIODS.get(row['tuition_period'], '')}".strip()
        )
    if row["min_gpa"] is not None:
        gpa = _number(row["min_gpa"]) + (f"/{_number(row['gpa_scale'])}" if row["gpa_scale"] else "")
    fields = (
        ("Trường", row["university"]),
        ("Bậc học", DEGREES.get(row["degree"], row["degree"])),
        ("Học phí sinh viên quốc tế", tuition),
        ("Kỳ nhập học", row["intake"]),
        ("IELTS tối thiểu", _number(row["min_ielts"]) if row["min_ielts"] is not None else None),
        ("GPA tối thiểu", gpa),
        ("Hạn nộp vào chương trình", _deadline(row, today)),
        ("Yêu cầu", row["requirements"]),
    )
    mark = f" {UNVERIFIED}" if row["needs_review"] else ""
    lines = [f"Chương trình: {row['program_name']}{mark}"]
    return "\n".join(lines + [f"{label}: {value}" for label, value in fields if value])


def by_relevance(understanding: Understanding) -> Callable[[dict], int]:
    asked = {w.lower() for w in WORD.findall(f"{understanding.rewrittenVi} {understanding.queryEn}")} - COMMON
    return lambda row: -len(asked & {word.lower() for word in WORD.findall(row["program_name"])})


def page_doc(rows: list[dict], today: date, hidden: int = 0) -> Doc:
    first, unverified = rows[0], any(row["needs_review"] for row in rows)
    title = next((row["university"] for row in rows if row["university"]), None)
    title = f"{title} › Chương trình học" if title else f"Chương trình học: {first['program_name']}"
    parts = [program_text(row, today) for row in rows]
    if hidden or any(row["page_partial"] for row in rows):
        parts.insert(0, INCOMPLETE)
    if unverified:
        parts.insert(
            0, f"Mục ghi {UNVERIFIED} do máy trích, chưa có người kiểm: cần đối chiếu trang của trường."
        )
    return Doc(
        id=f"sql:{first['scholarship_id']}#programs_of:{first['source_url']}",
        title=f"{UNVERIFIED} {title}" if unverified else title,
        url=first["source_url"],
        updatedAt=max(row["crawled_at"] for row in rows).isoformat(),
        kind="programPage",
        text="\n\n".join(parts),
        scholarshipId=str(first["scholarship_id"]),
    )


def programs_of(
    cursor: psycopg.Cursor, ids: list[str], understanding: Understanding, today: date
) -> list[Doc]:
    if not ids:
        return []
    rows = cursor.execute(*programs_query(ids, today)).fetchall()
    # sorted ổn định: chương trình được hỏi tên lên đầu, còn lại giữ dòng đã duyệt trước
    pages: dict[str, list[dict]] = {}
    for row in sorted(rows, key=by_relevance(understanding)):
        pages.setdefault(row["source_url"], []).append(row)
    return [
        page_doc(page[:MAX_PROGRAMS], today, hidden=len(page[MAX_PROGRAMS:]))
        for page in list(pages.values())[:MAX_PAGES]
    ]
