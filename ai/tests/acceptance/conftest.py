"""Fixture của test nghiệm thu phần ai/. Spec: docs/build/mcpServer/spec.md."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app_from_env
from tests.conftest import TEST_KEY


@pytest.fixture
def tfidf(monkeypatch) -> TestClient:
    """Dựng app đúng như lệnh chạy thật: chỉ qua biến môi trường."""
    monkeypatch.setenv("RANK_KEY", TEST_KEY)
    monkeypatch.setenv("RANK_MODEL", "tfidf")
    return TestClient(create_app_from_env())
