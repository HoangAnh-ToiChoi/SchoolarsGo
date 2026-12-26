"""Các lớp lọc chữ cào từ web có bỏ oan câu thật không. Không gọi model.

    uv run --env-file .env python eval/checkTextFilters.py

Chạy trên mọi học bổng trong Postgres, in từng câu bị bỏ kèm tên lớp để người đọc xem, rồi tổng số. Chữ của
trang web chỉ in ra màn hình, không ghi file, vì repo công khai.
"""

import sys
from collections import Counter
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot import factory  # noqa: E402
from chatbot.config.settings import get_settings  # noqa: E402
from chatbot.data.open_filter import vn_today  # noqa: E402
from chatbot.llm.contacts import visible  # noqa: E402
from chatbot.llm.source_guard import SENTENCE, without_fake_facts, without_orders  # noqa: E402
from chatbot.llm.stray_claims import without_stray_claims  # noqa: E402
from chatbot.retrieval.deadlines import FACT_COLUMNS, facts_of  # noqa: E402
from chatbot.retrieval.sql_queries import TEXT_COLUMNS  # noqa: E402

COLUMNS = ", ".join(dict.fromkeys(("id", "title", *FACT_COLUMNS, *TEXT_COLUMNS)))


def removed_by(sentence: str, facts) -> str:
    """Lớp đầu tiên đụng tới câu này; rỗng khi câu đi qua nguyên vẹn."""
    if without_fake_facts(sentence) != sentence:
        return "giả dòng dữ kiện"
    if without_orders(sentence) != visible(sentence):
        return "ra lệnh hoặc quảng cáo"
    if without_stray_claims(sentence, facts) != sentence:
        return f"trái dữ liệu đã kiểm ({facts.state})"
    return ""


def check_rows(rows: list[dict], today) -> tuple[Counter, list[tuple[str, str, str, str]]]:
    counts, removed = Counter(), []
    for row in rows:
        facts = facts_of(row, today)
        for column in ("title", *TEXT_COLUMNS):
            for line in (row[column] or "").splitlines():
                for sentence in filter(str.strip, SENTENCE.split(line)):
                    reason = removed_by(sentence, facts)
                    counts[reason or "giữ nguyên"] += 1
                    if reason:
                        removed.append((reason, str(row["id"])[:8], column, sentence))
    return counts, removed


def main() -> None:
    with factory.connect_postgres(get_settings()) as connection:
        cursor: psycopg.Cursor = connection.cursor(row_factory=dict_row)
        rows = cursor.execute(f"SELECT {COLUMNS} FROM scholarships ORDER BY id").fetchall()
    counts, removed = check_rows(rows, vn_today())
    for reason, key, column, sentence in removed:
        print(f"[{reason}] {key} {column}: {sentence[:300]}")
    print(f"\n{len(rows)} học bổng, {counts.total()} câu")
    for reason, count in counts.most_common():
        print(f"  {reason}: {count}")


if __name__ == "__main__":
    main()
