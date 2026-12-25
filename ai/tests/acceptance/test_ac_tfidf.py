"""AC-9 và AC-10: RANK_MODEL=tfidf đúng hợp đồng, điểm không phụ thuộc lô."""

import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

AI = Path(__file__).resolve().parents[2]
REPO = AI.parent
BASE_COMMIT = "595dfdcb"
FIELDS = (
    "data science", "public health", "mechanical engineering", "international law", "fine arts",
    "computer science", "economics", "climate policy", "khoa học dữ liệu", "y tế công cộng",
)  # fmt: skip
SCORE_SCRIPT = """
import json, os, sys
from fastapi.testclient import TestClient
from app.main import create_app_from_env
body = json.load(sys.stdin)
headers = {"x-internal-key": os.environ["RANK_KEY"]}
print(json.dumps(TestClient(create_app_from_env()).post("/v1/rank", json=body, headers=headers).json()))
"""


def item(number: int) -> dict:
    field, other = FIELDS[number % 10], FIELDS[number * 7 % 10]
    text = f"Scholarship {number} · Funding for {field} students and research in {other} · {field}"
    digest = hashlib.sha256(text.encode()).hexdigest()
    return {"id": f"id-{number:03d}", "contentHash": digest, "title": f"Scholarship {number}", "text": text}


POOL = [item(number) for number in range(300)]


def rank_body(contract, items: list[dict]) -> dict:
    return {**contract("rankRequest.json"), "items": items, "options": {"limit": 200, "explain": True}}


def scores(client, headers, contract, items: list[dict]) -> dict[str, float]:
    response = client.post("/v1/rank", json=rank_body(contract, items), headers=headers)
    assert response.status_code == 200, response.text
    return {result["id"]: result["score"] for result in response.json()["results"]}


def assert_ordered(results: list[dict]) -> None:
    assert results == sorted(results, key=lambda result: (-result["score"], result["id"]))
    assert all(0 <= result["score"] <= 1 for result in results)


# --- AC-9 ---


def test_ac9_rank_has_contract_shape(tfidf, headers, contract):
    response = tfidf.post("/v1/rank", json=contract("rankRequest.json"), headers=headers)
    sample, body = contract("rankResponse.json"), response.json()
    assert response.status_code == 200
    assert body.keys() == sample.keys()
    assert body["version"] == sample["version"]
    assert body["model"].startswith("tfidf")
    assert body["skipped"] == sample["skipped"]
    # Hồ sơ ngành data science: Chevening (data science) phải trên Public Health
    assert [result["id"] for result in body["results"]] == [result["id"] for result in sample["results"]]
    assert_ordered(body["results"])
    for result in body["results"]:
        assert result.keys() == {"id", "score", "reasons"}
        assert len(result["reasons"]) <= 3
        for reason in result["reasons"]:
            assert reason.keys() == {"kind", "text"}
            assert reason["kind"] in ("field", "experience", "requirement")


def test_ac9_explain_false_and_limit(tfidf, headers, contract):
    payload = contract("rankRequest.json")
    payload["options"] = {"limit": 1, "explain": False}
    (result,) = tfidf.post("/v1/rank", json=payload, headers=headers).json()["results"]
    assert result.keys() == {"id", "score"}


def test_ac9_similar_and_health_have_contract_shape(tfidf, headers, contract):
    body = tfidf.post("/v1/similar", json=contract("similarRequest.json"), headers=headers).json()
    sample = contract("similarResponse.json")
    assert body.keys() == sample.keys()
    assert {result["id"] for result in body["results"]} == {result["id"] for result in sample["results"]}
    assert_ordered(body["results"])

    health = tfidf.get("/health").json()
    assert health.keys() == contract("health.json").keys()
    assert health["ready"] is True and health["model"] == body["model"]


def test_ac9_errors_match_contract(tfidf, headers, contract):
    request = contract("rankRequest.json")
    assert tfidf.post("/v1/rank", json=request).json() == contract("errorUnauthorized.json")
    bad = tfidf.post("/v1/rank", json={"items": "x"}, headers=headers)
    assert (bad.status_code, bad.json()) == (400, contract("errorInvalidRequest.json"))
    many = tfidf.post("/v1/rank", json=rank_body(contract, POOL[:201]), headers=headers)
    assert (many.status_code, many.json()) == (413, contract("errorTooManyItems.json"))


def test_ac9_contract_files_are_unchanged():
    def git(*args: str) -> subprocess.CompletedProcess:
        return subprocess.run(["git", *args], cwd=REPO, capture_output=True, text=True, timeout=30)

    if git("cat-file", "-e", f"{BASE_COMMIT}^{{commit}}").returncode:
        pytest.skip(f"bản clone này không có commit {BASE_COMMIT} để so")
    # Chỉ hợp đồng xếp hạng: contracts/chat/ là của trang chat, đổi theo việc khác
    assert git("diff", BASE_COMMIT, "--", "contracts/rank/").stdout == ""


# --- AC-10 ---


def test_ac10_score_does_not_depend_on_batch(tfidf, headers, contract):
    first = scores(tfidf, headers, contract, POOL[:200])
    second = scores(tfidf, headers, contract, POOL[100:])
    shared = first.keys() & second.keys()
    assert len(shared) == 100
    assert {key: first[key] for key in shared} == {key: second[key] for key in shared}
    # Một mình một lô, và đảo thứ tự
    assert scores(tfidf, headers, contract, [POOL[150]]) == {"id-150": first["id-150"]}
    assert scores(tfidf, headers, contract, POOL[199::-1]) == first
    # Điểm phải phân biệt được, không phải một hằng số
    assert len(set(first.values())) > 5
    assert all(0 <= score <= 1 for score in first.values())


def test_ac10_same_result_in_a_new_process(contract):
    """Thứ tự duyệt set đổi theo PYTHONHASHSEED: cộng số thực khác thứ tự thì điểm lệch."""
    body = json.dumps(rank_body(contract, POOL[:200]))
    answers = []
    for seed in ("1", "2"):
        env = {**os.environ, "RANK_KEY": "k", "RANK_MODEL": "tfidf", "PYTHONHASHSEED": seed}
        command = [sys.executable, "-c", SCORE_SCRIPT]
        done = subprocess.run(
            command, cwd=AI, env=env, input=body, capture_output=True, text=True, timeout=60
        )
        assert done.returncode == 0, done.stderr[-400:]
        answers.append(json.loads(done.stdout))
    assert answers[0]["results"]
    assert answers[0] == answers[1]
