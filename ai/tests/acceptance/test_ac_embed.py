"""AC-14, phần không cần model. Chạy với model thật thì kiểm tay (chatbot/tests/acceptance/README.md)."""

import json
import os
import re
import socket
import subprocess
import sys
import time
import tomllib
import urllib.error
import urllib.request
from pathlib import Path

import pytest

AI = Path(__file__).resolve().parents[2]
MODEL = "intfloat/multilingual-e5-small"
REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"


def test_ac14_model_and_revision_are_pinned():
    code = "\n".join(path.read_text(encoding="utf-8") for path in (AI / "app").rglob("*.py"))
    assert MODEL in code
    assert REVISION in code


def test_ac14_embed_libraries_are_optional():
    project = tomllib.loads((AI / "pyproject.toml").read_text(encoding="utf-8"))
    groups = {**project["project"].get("optional-dependencies", {}), **project["dependency-groups"]}

    def names(requirements: list) -> set[str]:
        texts = [text for text in requirements if isinstance(text, str)]
        return {re.split(r"[\s\[<>=!~;]", text, maxsplit=1)[0].lower() for text in texts}

    always = names(project["project"]["dependencies"]) | names(project["dependency-groups"]["dev"])
    assert not always & {"onnxruntime", "tokenizers", "torch", "sentence-transformers"}
    assert any({"onnxruntime", "tokenizers"} <= names(group) for group in groups.values())
    lock = (AI / "uv.lock").read_text(encoding="utf-8")
    assert 'name = "torch"' not in lock


def test_ac14_health_is_not_ready_without_model(tmp_path):
    """Chưa có model trong máy và không có mạng: /health vẫn trả lời, `ready` là false."""
    pytest.importorskip("onnxruntime", reason="chưa cài nhóm tùy chọn của embed")
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    env = {
        **os.environ,
        "RANK_KEY": "k",
        "RANK_MODEL": "embed",
        "HF_HOME": str(tmp_path),
        "HF_HUB_OFFLINE": "1",
        # Cổng 1 không có gì nghe: có cố tải thì cũng không ra mạng được
        **dict.fromkeys(("HTTPS_PROXY", "HTTP_PROXY"), "http://127.0.0.1:1"),
        "NO_PROXY": "127.0.0.1",
    }
    command = [sys.executable, "-m", "uvicorn", "app.main:create_app_from_env", "--factory"]
    with (tmp_path / "ai.log").open("w") as log:
        process = subprocess.Popen([*command, "--port", str(port)], cwd=AI, env=env, stdout=log, stderr=log)
    try:
        end = time.monotonic() + 20
        while True:
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=2) as response:
                    health = json.load(response)
                break
            except (urllib.error.URLError, ConnectionError):
                assert process.poll() is None, (tmp_path / "ai.log").read_text()[-400:]
                assert time.monotonic() < end, "/health không trả lời trong 20 giây"
                time.sleep(0.1)
        assert health["ready"] is False
        assert health["model"].startswith("embed")
    finally:
        process.kill()
        process.wait()
