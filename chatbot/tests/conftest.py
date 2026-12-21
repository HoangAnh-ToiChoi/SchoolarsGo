"""Fixture và factory dùng chung cho mọi test (chạy ở CHATBOT_MODE=mock, không mạng, không model)."""

import dataclasses
from datetime import date
from pathlib import Path

import pytest
from qdrant_client import QdrantClient

from chatbot.api.app import create_app
from chatbot.api.auth import sign
from chatbot.config.settings import Settings
from chatbot.data.export_reader import read_rows
from chatbot.data.prepare import prepare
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
