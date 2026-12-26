"""MCP server với dịch vụ ai/ thật (RANK_MODEL=tfidf), học bổng giả trong bộ nhớ, không cần Docker.

Cần môi trường của cả hai thư mục: `cd ai && uv sync`, rồi trong chatbot/ chạy
uv run pytest tests/test_mcp_real_ai.py
Chưa có ai/.venv thì bỏ qua, nên CI của chatbot/ không chạy file này.
"""

import os
import socket
import subprocess
import time
from pathlib import Path

import httpx
import pytest

from chatbot.mcp.limits import Gate
from chatbot.mcp.rank_client import RankClient
from chatbot.mcp.server import ScholarsGoServer
from chatbot.mcp.tools import add_tools
from tests.test_mcp_tools import TODAY, FakeStore, row

AI = Path(__file__).resolve().parents[2] / "ai"
PYTHON = AI / ".venv" / "bin" / "python"
KEY = "real-ai-test-key"
TITLES = ("Master in Data Science", "Political Science Award", "Fine Arts Fellowship")

pytestmark = [
    pytest.mark.anyio,
    pytest.mark.skipif(not PYTHON.exists(), reason="chưa có ai/.venv (cd ai && uv sync)"),
]


@pytest.fixture
def service(tmp_path, monkeypatch):
    # Cổng 1 không có gì nghe: client mà dùng proxy của môi trường thì hỏng ngay
    for name in ("HTTP_PROXY", "http_proxy", "ALL_PROXY"):
        monkeypatch.setenv(name, "http://127.0.0.1:1")
    monkeypatch.delenv("NO_PROXY", raising=False)
    monkeypatch.delenv("no_proxy", raising=False)
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    command = [PYTHON, "-m", "uvicorn", "app.main:create_app_from_env", "--factory", "--port", str(port)]
    env = {**os.environ, "RANK_KEY": KEY, "RANK_MODEL": "tfidf"}
    url = f"http://127.0.0.1:{port}"
    with (tmp_path / "ai.log").open("w") as log:
        process = subprocess.Popen(command, cwd=AI, env=env, stdout=log, stderr=log)
    try:
        end = time.monotonic() + 20
        while True:
            try:
                httpx.get(f"{url}/health", timeout=2, trust_env=False)
                break
            except httpx.TransportError:
                assert process.poll() is None, (tmp_path / "ai.log").read_text()[-400:]
                assert time.monotonic() < end, "ai/ không khởi động trong 20 giây"
                time.sleep(0.1)
        yield process, url
    finally:
        process.kill()
        process.wait()


def make_server(url: str, key: str) -> ScholarsGoServer:
    rows = [row(title, title=title, summary=None, field_of_study=None) for title in TITLES]
    server = ScholarsGoServer(Gate())
    add_tools(server, FakeStore(*rows), RankClient(url, key), lambda: TODAY)
    return server


async def test_recommend_with_real_service_then_without_it(service):
    process, url = service
    arguments = {"field": "data science", "targetDegree": "Master"}

    ranked = (await make_server(url, KEY).call_tool("recommendScholarships", arguments)).structured_content
    assert (ranked["rankedBy"], ranked["model"]) == ("score", "tfidf-cosine-1")
    assert [item["title"] for item in ranked["items"]] == list(TITLES)
    assert [bool(item["reasons"]) for item in ranked["items"]] == [True, False, False]

    wrong = (await make_server(url, "sai").call_tool("recommendScholarships", arguments)).structured_content
    process.kill()
    process.wait()
    down = (await make_server(url, KEY).call_tool("recommendScholarships", arguments)).structured_content
    for fallback in (wrong, down):
        assert fallback["rankedBy"] == "deadline" and len(fallback["items"]) == 3
