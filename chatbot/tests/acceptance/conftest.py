"""Fixture của test nghiệm thu MCP server. Spec: docs/build/mcpServer/spec.md. Cách chạy: README.md."""

from collections.abc import Iterator
from pathlib import Path

import pytest

from tests.acceptance import postgres, seed
from tests.acceptance.client import HttpServer, StdioServer, base_env, http_server
from tests.acceptance.rank_stub import KEY, RankStub

REPO = Path(__file__).resolve().parents[3]
READER_SQL = REPO / "docs" / "build" / "mcpServer" / "mcpReader.sql"


@pytest.fixture(scope="session")
def database() -> Iterator[None]:
    """Container tạm đã có schema v2 và dữ liệu giả, chưa có role mcp_reader."""
    started = postgres.container()
    try:
        started.__enter__()
    except postgres.Unavailable as reason:
        pytest.skip(f"cần Postgres tạm ở cổng {postgres.PORT}: {reason}")
    try:
        with postgres.admin() as connection:
            seed.fill(connection)
        yield
    finally:
        started.__exit__(None, None, None)


@pytest.fixture(scope="session")
def reader(database) -> str:
    """Chuỗi kết nối của role do đúng file mcpReader.sql tạo ra: mọi test chạy với quyền thật."""
    assert READER_SQL.exists(), f"chưa có {READER_SQL.relative_to(REPO)}"
    postgres.run_sql_file(READER_SQL.read_text(encoding="utf-8"))
    with postgres.admin() as connection:
        connection.execute(f"ALTER ROLE mcp_reader PASSWORD '{postgres.READER_PASSWORD}'")
    return postgres.READER_DSN


@pytest.fixture
def rank() -> Iterator[RankStub]:
    stub = RankStub()
    yield stub
    stub.close()


@pytest.fixture
def env(reader, rank) -> dict:
    return base_env(reader, rank.url, KEY)


@pytest.fixture
def stdio(env, tmp_path) -> StdioServer:
    return StdioServer(env, tmp_path)


@pytest.fixture
def http(env, tmp_path) -> Iterator[HttpServer]:
    with http_server(env, tmp_path) as server:
        yield server
