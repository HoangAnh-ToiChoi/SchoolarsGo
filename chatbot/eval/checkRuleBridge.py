"""Kiểm cầu nối chat cũ (eval/ruleChat.mjs): câu mà regex cũ vốn hỗ trợ phải ra đúng kết quả SQL viết tay.

    uv run --env-file .env python eval/checkRuleBridge.py

Câu SQL ở đây viết độc lập với bộ lọc giả trong ruleChat.mjs, chạy thẳng trên Postgres local. Cột degree có
thể ghi nhiều bậc ("Bachelor, Master"): khớp khi có bậc được hỏi, xem lý do ở đầu ruleChat.mjs.
"""

import sys
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chatbot.config.settings import get_settings  # noqa: E402
from chatbot.evaluation.rule_baseline import ROWS_SQL, plain_row, run_rule_chat  # noqa: E402

AS_OF = "2026-12-22"
GPA = "(min_gpa IS NULL OR min_gpa <= {})"
IELTS = "(min_ielts IS NULL OR min_ielts <= {})"
DEGREE = "(degree = 'Any' OR '{}' = ANY(string_to_array(degree, ', ')))"
MASTER = DEGREE.format("Master")
# Hai câu đầu là ví dụ chính chat cũ gợi ý cho người dùng
CASES = [
    ("học bổng Nhật thạc sĩ GPA 3.2", f"country ILIKE '%%Japan%%' AND {MASTER} AND {GPA.format(3.2)}"),
    ("học bổng Úc IELTS 6.5", f"country ILIKE '%%Australia%%' AND {IELTS.format(6.5)}"),
    ("học bổng thạc sĩ ở Hà Lan", f"country ILIKE '%%Netherlands%%' AND {MASTER}"),
    ("tìm học bổng tiến sĩ ở Anh", f"country ILIKE '%%United Kingdom%%' AND {DEGREE.format('PhD')}"),
    ("học bổng Hàn Quốc", "country ILIKE '%%South Korea%%'"),
    ("học bổng cử nhân New Zealand", f"country ILIKE '%%New Zealand%%' AND {DEGREE.format('Bachelor')}"),
]
OPEN = "is_active AND (deadline IS NULL OR deadline::date >= %s)"


def main() -> int:
    items = [{"id": str(i), "question": text, "history": []} for i, (text, _) in enumerate(CASES)]
    failed = 0
    connection = psycopg.connect(get_settings().database_url, row_factory=dict_row)
    with connection, connection.cursor() as cursor:
        rows = [plain_row(row) for row in cursor.execute(ROWS_SQL).fetchall()]
        for (text, where), turn in zip(CASES, run_rule_chat(rows, items, AS_OF), strict=True):
            order = "ORDER BY deadline ASC NULLS LAST, id LIMIT 8"
            sql = f"SELECT id::text AS id FROM scholarships WHERE {OPEN} AND {where} {order}"
            wanted = [row["id"] for row in cursor.execute(sql, [AS_OF]).fetchall()]
            same = turn["ids"] == wanted
            failed += not same
            print("KHỚP" if same else "LỆCH", f"{len(turn['ids'])}/{len(wanted)}", turn["kind"], text)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
