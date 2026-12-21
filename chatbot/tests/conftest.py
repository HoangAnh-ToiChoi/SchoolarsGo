"""Fixture và factory dùng chung cho mọi test (chạy ở CHATBOT_MODE=mock, không mạng, không model)."""

import dataclasses
import os
import uuid
from datetime import date
from pathlib import Path

import psycopg
import pytest
from qdrant_client import QdrantClient

from chatbot.api.app import create_app
from chatbot.api.auth import sign
from chatbot.config.settings import Settings
from chatbot.data.export_reader import read_rows
from chatbot.data.prepare import prepare
from chatbot.db.migrate import migration_files, run_migrations
from chatbot.graph.mock import MOCK_DEPS

FIXTURES = Path(__file__).parent / "fixtures"
CONTRACTS = Path(__file__).resolve().parents[2] / "contracts" / "chat"
SAMPLE_JSONL = FIXTURES / "scholarships.sample.jsonl"
TODAY = date(2026, 12, 21)
KEY = "test-key"
NOW = 1_800_000_000


def fixture_id(suffix: str) -> str:
    return f"00000000-0000-4000-8000-0000000000{suffix}"


def signed_headers(body: bytes, timestamp: int = NOW, user_id: str = "u-1", key: str = KEY) -> dict:
    return {
        "x-timestamp": str(timestamp),
        "x-user-id": user_id,
        "x-signature": sign(key, str(timestamp), user_id, body),
        "content-type": "application/json",
    }


def make_app(**deps_overrides):
    deps = dataclasses.replace(MOCK_DEPS, **deps_overrides)
    return create_app(Settings(key=KEY), deps=deps, clock=lambda: NOW)


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture
def sample_rows():
    return read_rows(SAMPLE_JSONL)


@pytest.fixture
def prepared(sample_rows):
    return prepare(sample_rows, None, TODAY)


@pytest.fixture
def chunks(prepared):
    return prepared[0]


@pytest.fixture
def client() -> QdrantClient:
    return QdrantClient(":memory:")


@pytest.fixture
def pg_connect():
    """Postgres thật (chạy `uv run --env-file .env pytest`), mỗi test một schema riêng rồi xóa.

    Trả hàm mở kết nối trỏ vào schema đó: không đụng bảng thật của laptop. Không có DATABASE_URL thì bỏ qua.
    """
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip("cần DATABASE_URL (Postgres local)")
    schema = f"pytest_{uuid.uuid4().hex[:12]}"

    def connect() -> psycopg.Connection:
        return psycopg.connect(url, options=f"-c search_path={schema}")

    with psycopg.connect(url, autocommit=True) as admin:
        admin.execute(f"CREATE SCHEMA {schema}")
        try:
            with connect() as connection:
                run_migrations(connection, migration_files())
            yield connect
        finally:
            admin.execute(f"DROP SCHEMA {schema} CASCADE")
