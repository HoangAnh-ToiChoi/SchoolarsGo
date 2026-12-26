"""Bảng programs ở Postgres local: nạp kết quả trích và ghi quyết định duyệt.

Trang không đổi thì dòng người đã duyệt hoặc đã loại giữ nguyên. Trang đổi thì dòng nào khác giá trị phải
duyệt lại. Kết quả trích hỏng không xóa dòng nào.
"""

import json
from collections import Counter
from datetime import date, datetime
from decimal import Decimal

import psycopg

VALUE_COLUMNS = (
    "university", "tuition", "currency", "tuition_period", "intake", "min_ielts", "min_gpa", "gpa_scale",
    "deadline", "requirements",
)  # fmt: skip
COLUMNS = (
    "scholarship_id", "source_url", "program_name", "degree", *VALUE_COLUMNS, "evidence", "page_sha256",
    "page_partial", "crawled_at", "extract_model",
)  # fmt: skip
INSERT_SQL = f"INSERT INTO programs ({', '.join(COLUMNS)}) VALUES ({', '.join(['%s'] * len(COLUMNS))})"
UPDATE_SQL = (
    f"UPDATE programs SET {', '.join(f'{column} = %s' for column in COLUMNS)}, "
    "needs_review = true, reviewed_at = NULL, rejected_at = NULL WHERE id = %s"
)
SEEN_SQL = "UPDATE programs SET page_sha256 = %s, page_partial = %s, crawled_at = %s WHERE id = %s"
RECHECK_SQL = "UPDATE programs SET needs_review = true, reviewed_at = NULL WHERE id = %s"
EXISTING_SQL = (
    f"SELECT id, program_name, degree, {', '.join(VALUE_COLUMNS)}, page_sha256, needs_review, rejected_at "
    "FROM programs WHERE scholarship_id = %s AND source_url = %s"
)
REVIEW_SQL = {
    "approve": "UPDATE programs SET needs_review = false, reviewed_at = now(), rejected_at = NULL "
    "WHERE id = %s",
    "reject": "UPDATE programs SET rejected_at = now(), reviewed_at = now() WHERE id = %s",
}
PENDING_SQL = (
    f"SELECT p.id::text AS id, s.title, p.program_name, p.degree, "
    f"{', '.join(f'p.{column}' for column in VALUE_COLUMNS)}, p.source_url, p.evidence "
    "FROM programs p JOIN scholarships s ON s.id = p.scholarship_id "
    "WHERE p.needs_review AND p.rejected_at IS NULL ORDER BY s.title, p.source_url, p.program_name"
)


def row_values(program: dict) -> dict:
    tuition, gpa = program["tuition"] or {}, program["minGpa"] or {}
    return {
        "university": (program["university"] or {}).get("value"),
        "tuition": tuition.get("value"),
        "currency": tuition["currency"].upper() if tuition else None,
        "tuition_period": tuition.get("period"),
        "intake": (program["intake"] or {}).get("value"),
        "min_ielts": (program["minIelts"] or {}).get("value"),
        "min_gpa": gpa.get("value"),
        "gpa_scale": gpa.get("scale"),
        "deadline": (program["deadline"] or {}).get("value"),
        "requirements": "\n".join(f"- {text}" for text in program["requirements"]) or None,
    }


def _plain(value):
    """Postgres trả Decimal, datetime; kết quả trích là số và chuỗi ngày: đưa về một dạng để so."""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return float(value) if isinstance(value, (Decimal, int, float)) else value


def _key(name: str, degree: str | None) -> tuple[str, str | None]:
    return name.casefold(), degree


def load_page(cursor: psycopg.Cursor, scholarship_id: str, page: dict, model: str) -> Counter:
    done: Counter = Counter()
    old = {
        _key(row["program_name"], row["degree"]): row
        for row in cursor.execute(EXISTING_SQL, (scholarship_id, page["url"])).fetchall()
    }
    for program in page["programs"]:
        degree = (program["degree"] or {}).get("value")
        values, row = row_values(program), old.pop(_key(program["name"], degree), None)
        params = (
            scholarship_id, page["url"], program["name"], degree, *values.values(),
            json.dumps(program["evidence"], ensure_ascii=False), page["sha256"], page["partial"],
            page["crawledAt"], model,
        )  # fmt: skip
        if row is None:
            cursor.execute(INSERT_SQL, params)
            done["new"] += 1
            continue
        judged = not row["needs_review"] or row["rejected_at"] is not None
        same = all(_plain(row[column]) == _plain(value) for column, value in values.items())
        if same or (judged and row["page_sha256"] == page["sha256"]):
            cursor.execute(SEEN_SQL, (page["sha256"], page["partial"], page["crawledAt"], row["id"]))
            done["kept"] += 1
        else:
            cursor.execute(UPDATE_SQL, (*params, row["id"]))
            done["changed"] += 1
    # Dòng cũ mà lượt trích này không thấy
    for row in old.values():
        rejected = row["rejected_at"] is not None
        judged = rejected or not row["needs_review"]
        if judged and row["page_sha256"] == page["sha256"]:
            done["kept"] += 1
        elif judged and not rejected:
            # Đã duyệt mà trang mới không còn: có thể trang bỏ, có thể model sót, nên để người xem lại
            cursor.execute(RECHECK_SQL, (row["id"],))
            done["recheck"] += 1
        else:
            cursor.execute("DELETE FROM programs WHERE id = %s", (row["id"],))
            done["removed"] += 1
    return done


def load_programs(cursor: psycopg.Cursor, pages: list[dict], model: str) -> Counter:
    known = {row["id"] for row in cursor.execute("SELECT id::text AS id FROM scholarships").fetchall()}
    done: Counter = Counter()
    for page in pages:
        if page["programs"] is None:
            done["failedPages"] += 1
            continue
        for scholarship_id in page["scholarshipIds"]:
            if scholarship_id in known:
                done += load_page(cursor, scholarship_id, page, model)
            else:
                done["unknownScholarship"] += 1
    return done


def review_programs(cursor: psycopg.Cursor, decisions: dict[str, list[str]]) -> int:
    """`decisions`: approve / reject → phần đầu của id (in ở danh sách chờ duyệt). Mã mơ hồ thì dừng."""
    ids = [row["id"] for row in cursor.execute("SELECT id::text AS id FROM programs").fetchall()]
    count = 0
    for action, prefixes in decisions.items():
        for prefix in prefixes:
            found = [item for item in ids if item.startswith(prefix.lower())]
            if len(found) != 1:
                raise ValueError(f"mã {prefix!r} khớp {len(found)} chương trình")
            cursor.execute(REVIEW_SQL[action], (found[0],))
            count += 1
    return count
