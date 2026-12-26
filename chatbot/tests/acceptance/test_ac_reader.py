"""AC-20: role mcp_reader do mcpReader.sql tạo ra, và server dừng khi thiếu cấu hình."""

import subprocess

import psycopg
import pytest

from tests.acceptance import postgres
from tests.acceptance.client import base_env, run_command
from tests.acceptance.seed import ROWS

FORBIDDEN = {
    "insert": "INSERT INTO v2.scholarships (id, title, updated_at) VALUES (gen_random_uuid(), 'x', now())",
    "update": "UPDATE v2.scholarships SET title = 'x'",
    "delete": "DELETE FROM v2.scholarships",
    "truncate": "TRUNCATE v2.scholarships",
    "createInV2": "CREATE TABLE v2.extra (id int)",
    "createInPublic": "CREATE TABLE public.extra (id int)",
    "readPrograms": "SELECT * FROM v2.programs",
    "readSyncState": "SELECT * FROM v2.sync_state",
    "readPublicScholarships": "SELECT * FROM public.scholarships",
    "readTurnMetrics": "SELECT * FROM public.turn_metrics",
    "readPasswords": "SELECT * FROM pg_authid",
}


def test_ac20_reader_can_read_v2_scholarships(reader):
    with psycopg.connect(reader) as connection:
        count = connection.execute("SELECT count(*) FROM v2.scholarships").fetchone()[0]
        assert count == len(ROWS)
        assert connection.execute("SHOW default_transaction_read_only").fetchone()[0] == "on"


@pytest.mark.parametrize("name", FORBIDDEN)
def test_ac20_everything_else_is_denied(reader, name):
    """Tự bật quyền ghi trước: phải chặn bằng quyền thật, không chỉ bằng chế độ chỉ đọc."""
    with psycopg.connect(reader) as connection:
        connection.execute("SET TRANSACTION READ WRITE")
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute(FORBIDDEN[name])


def test_ac20_read_only_mode_is_on_by_default(reader):
    with psycopg.connect(reader) as connection, pytest.raises(psycopg.errors.ReadOnlySqlTransaction):
        connection.execute("CREATE TEMP TABLE extra (id int)")


def test_ac20_role_has_no_special_power(reader):
    query = (
        "SELECT rolconnlimit, rolsuper, rolcreaterole, rolcreatedb, rolbypassrls FROM pg_roles "
        "WHERE rolname = 'mcp_reader'"
    )
    with postgres.admin() as connection:
        limit, *powers = connection.execute(query).fetchone()
    assert 1 <= limit <= 5
    assert not any(powers)


@pytest.mark.parametrize("url", [None, ""])
@pytest.mark.parametrize("extra", [(), ("--http", "--port", "8010")])
def test_ac20_server_stops_without_database_url(tmp_path, url, extra):
    try:
        done = run_command(base_env(url), tmp_path, *extra)
    except subprocess.TimeoutExpired:
        pytest.fail("thiếu MCP_DATABASE_URL mà server vẫn chạy")
    assert done.returncode != 0
    assert "MCP_DATABASE_URL" in done.stderr
    assert not done.stdout
