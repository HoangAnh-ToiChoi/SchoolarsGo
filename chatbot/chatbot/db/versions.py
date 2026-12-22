"""Bảng riêng cho một bản dữ liệu (DATA_VERSION): dựng và so bản mới mà không đụng bản đang phục vụ.

Chỉ dữ liệu học bổng tách theo bản. Số đo lượt chat, câu hỏi mẫu, nhật ký cập nhật vẫn ở schema chung.
"""

import psycopg
from psycopg import sql

from chatbot.data.sync_db import sync_rows
from chatbot.schemas.data import ScholarshipRow

TABLES = ("scholarships", "programs", "sync_state")
# LIKE không chép khóa ngoại: thiếu nó thì học bổng bị gỡ để lại chương trình học mồ côi
FOREIGN_KEY = """
ALTER TABLE {schema}.programs DROP CONSTRAINT IF EXISTS programs_scholarship_fk;
ALTER TABLE {schema}.programs ADD CONSTRAINT programs_scholarship_fk
  FOREIGN KEY (scholarship_id) REFERENCES {schema}.scholarships (id) ON DELETE CASCADE;
"""


def create_schema(connection: psycopg.Connection, version: str, base: str = "public") -> None:
    schema, source = sql.Identifier(version), sql.Identifier(base)
    connection.execute(sql.SQL("CREATE SCHEMA IF NOT EXISTS {}").format(schema))
    for name in TABLES:
        table = sql.Identifier(name)
        command = sql.SQL("CREATE TABLE IF NOT EXISTS {}.{} (LIKE {}.{} INCLUDING ALL)")
        connection.execute(command.format(schema, table, source, table))
    connection.execute(sql.SQL(FOREIGN_KEY).format(schema=schema))


def replace_rows(cursor: psycopg.Cursor, rows: list[ScholarshipRow]) -> int:
    """Bảng chứa đúng các dòng của lần dựng này; giữ dòng cũ cùng id để không mất chương trình học."""
    cursor.execute("DELETE FROM scholarships WHERE id <> ALL(%s::uuid[])", ([row.id for row in rows],))
    return sync_rows(cursor, rows)
