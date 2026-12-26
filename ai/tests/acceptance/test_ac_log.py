"""AC-23, phía ai/: log của tiến trình uvicorn thật không chứa nội dung hồ sơ."""

import json
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx

AI = Path(__file__).resolve().parents[2]
MARK = "zqxprivate"


def bodies(sample: dict) -> list[bytes]:
    profile = {
        **sample["profile"],
        "target": {"degree": "master", "field": f"{MARK} field", "country": f"{MARK} country"},
        "certificates": [{"type": f"{MARK}cert", "score": 7}],
        "experience": f"{MARK} experience",
        "bio": f"{MARK} bio",
    }
    good = {**sample, "profile": profile}
    wrong_type = {**good, "profile": {**profile, "gpa4": f"{MARK}gpa"}}
    too_long = {**good, "profile": {**profile, "bio": MARK * 200}}
    too_many = {**good, "items": sample["items"][:1] * 201}
    payloads = [json.dumps(body).encode() for body in (good, wrong_type, too_long, too_many)]
    return [*payloads, f'{{"profile": "{MARK}'.encode()]


def test_ac23_ai_log_has_no_profile_text(tmp_path, contract):
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    env = {**os.environ, "RANK_KEY": "k", "RANK_MODEL": "tfidf"}
    command = [sys.executable, "-m", "uvicorn", "app.main:create_app_from_env", "--factory"]
    log_path = tmp_path / "ai.log"
    with log_path.open("w") as log:
        process = subprocess.Popen([*command, "--port", str(port)], cwd=AI, env=env, stdout=log, stderr=log)
    try:
        end = time.monotonic() + 20
        while True:
            try:
                httpx.get(f"http://127.0.0.1:{port}/health", timeout=2)
                break
            except httpx.TransportError:
                assert process.poll() is None, log_path.read_text()[-400:]
                assert time.monotonic() < end, "ai/ không khởi động trong 20 giây"
                time.sleep(0.1)
        headers = {"x-internal-key": "k", "content-type": "application/json"}
        url = f"http://127.0.0.1:{port}/v1/rank"
        sent = bodies(contract("rankRequest.json"))
        codes = [httpx.post(url, content=body, headers=headers, timeout=10).status_code for body in sent]
    finally:
        process.terminate()
        process.wait(10)
    assert codes == [200, 400, 400, 413, 400]
    log = log_path.read_text()
    assert "/v1/rank" in log
    assert MARK not in log.lower()
