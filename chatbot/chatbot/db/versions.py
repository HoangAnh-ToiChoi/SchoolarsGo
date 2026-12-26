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

# Bảng tạo từ trước không nhận cột mới của migration sau: so với bảng gốc rồi thêm phần thiếu
MISSING_COLUMNS = """
SELECT a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, pg_get_expr(d.adbin, d.adrelid)
FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
WHERE a.attrelid = %s::regclass AND a.attnum > 0 AND NOT a.attisdropped AND a.attname NOT IN (
  SELECT attname FROM pg_attribute WHERE attrelid = %s::regclass AND attnum > 0 AND NOT attisdropped
)
ORDER BY a.attnum
"""


def add_missing_columns(connection: psycopg.Connection, version: str, base: str, name: str) -> None:
    table = sql.Identifier(version, name)
    source = sql.Identifier(base, name).as_string(connection)
    missing = connection.execute(MISSING_COLUMNS, (source, table.as_string(connection))).fetchall()
    for column, kind, required, default in missing:
        command = sql.SQL("ALTER TABLE {} ADD COLUMN {} {}").format(
            table, sql.Identifier(column), sql.SQL(kind)
        )
        if default:
            command += sql.SQL(" DEFAULT ") + sql.SQL(default)
        if required:
            command += sql.SQL(" NOT NULL")
        connection.execute(command)


def create_schema(connection: psycopg.Connection, version: str, base: str = "public") -> None:
    schema, source = sql.Identifier(version), sql.Identifier(base)
    connection.execute(sql.SQL("CREATE SCHEMA IF NOT EXISTS {}").format(schema))
    for name in TABLES:
        table = sql.Identifier(name)
        command = sql.SQL("CREATE TABLE IF NOT EXISTS {}.{} (LIKE {}.{} INCLUDING ALL)")
        connection.execute(command.format(schema, table, source, table))
        add_missing_columns(connection, version, base, name)
    connection.execute(sql.SQL(FOREIGN_KEY).format(schema=schema))


def replace_rows(cursor: psycopg.Cursor, rows: list[ScholarshipRow]) -> int:
    """Bảng chứa đúng các dòng của lần dựng này; giữ dòng cũ cùng id để không mất chương trình học."""
    cursor.execute("DELETE FROM scholarships WHERE id <> ALL(%s::uuid[])", ([row.id for row in rows],))
    return sync_rows(cursor, rows)
