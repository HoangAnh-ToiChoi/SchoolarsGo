import json
from collections.abc import Callable
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

CONTRACTS = Path(__file__).resolve().parents[2] / "contracts" / "rank"
TEST_KEY = "test-key"


def load_contract(name: str) -> dict:
    path = CONTRACTS / name
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture
def contract() -> Callable[[str], dict]:
    return load_contract


@pytest.fixture
def headers() -> dict[str, str]:
    return {"x-internal-key": TEST_KEY, "x-request-id": "test-1"}


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(Settings(rank_key=TEST_KEY, rank_model="mock")))
