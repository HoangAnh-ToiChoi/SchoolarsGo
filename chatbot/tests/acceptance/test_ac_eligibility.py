"""AC-7: bản Python cho cùng kết quả với luật thật của backend trên bộ ca chung.

File chuẩn do scripts/eligibilityGolden.mjs sinh ra (giao diện: README.md cạnh đây). Không cần Postgres.
"""

import hashlib
import json
import shutil
import subprocess
from collections import defaultdict
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
CHATBOT, REPO = HERE.parents[1], HERE.parents[2]
CASES_FILE = HERE / "eligibilityCases.json"
GOLDEN_FILE = CHATBOT / "tests" / "fixtures" / "eligibilityGolden.json"
SCRIPT = CHATBOT / "scripts" / "eligibilityGolden.mjs"
CASES = json.loads(CASES_FILE.read_text(encoding="utf-8"))["cases"]
# Mọi file có luật hoặc bảng số mà evaluate() dùng tới
SOURCES = {
    "ScholarGo-api/src/services/eligibility/eligibility.service.js",
    "ScholarGo-api/src/constants/eligibility.js",
    "ScholarGo-api/src/constants/recommend.js",
    "ScholarGo-api/src/utils/eligibility/eligibility.js",
    "ScholarGo-api/src/utils/helpers.js",
}


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


@pytest.fixture(scope="module")
def golden() -> dict:
    assert GOLDEN_FILE.exists(), f"chưa có {GOLDEN_FILE.relative_to(REPO)}"
    return json.loads(GOLDEN_FILE.read_text(encoding="utf-8"))


def python_result(case: dict):
    from chatbot.mcp import eligibility

    if case["rule"] == "toGpa4":
        return eligibility.to_gpa4(case["value"], case["scale"])
    if case["rule"] == "toIelts":
        return eligibility.to_ielts(case["type"], case["score"])

    result = eligibility.evaluate(case["profile"], case["scholarship"], case["today"])
    # Bản Python được thêm trường (nhãn tiếng Việt); bốn trường của backend phải y hệt
    names = ("criterion", "status", "need", "have")
    checks = [{name: check[name] for name in names} for check in result["checks"]]
    return {"overall": result["overall"], "checks": checks}


@pytest.mark.parametrize("case", CASES, ids=lambda case: case["id"])
def test_ac7_python_matches_backend(golden, case):
    assert python_result(case) == golden["results"][case["id"]], case["note"]


def test_ac7_golden_is_current(golden):
    """Luật backend hoặc bộ ca đổi mà chưa sinh lại file chuẩn thì đỏ ở đây."""
    assert golden["sources"].keys() >= SOURCES
    changed = [name for name, digest in golden["sources"].items() if sha256(REPO / name) != digest]
    assert not changed, f"luật backend đã đổi: {changed}. Sinh lại file chuẩn rồi sửa bản Python"
    assert golden["casesSha256"] == sha256(CASES_FILE)
    assert golden["results"].keys() == {case["id"] for case in CASES}


def test_ac7_golden_comes_from_backend_rules(golden):
    """Chạy lại script: file chuẩn phải là kết quả của luật thật, không phải viết tay."""
    if not shutil.which("node"):
        pytest.skip("máy không có node để chạy luật của backend")
    flags = ["--import", "./register.js", "--experimental-test-module-mocks"]
    done = subprocess.run(
        ["node", *flags, str(SCRIPT)], cwd=REPO / "ScholarGo-api", capture_output=True, text=True, timeout=60
    )
    assert done.returncode == 0, done.stderr[-600:]
    assert json.loads(done.stdout) == golden


def test_ac7_cases_cover_every_status(golden):
    seen = defaultdict(set)
    for result in golden["results"].values():
        if isinstance(result, dict):
            seen["overall"].add(result["overall"])
            for check in result["checks"]:
                seen[check["criterion"]].add(check["status"])
    assert seen.pop("overall") == {"eligible", "ineligible", "unknown"}
    assert seen.keys() == {"degree", "gpa", "ielts", "nationality", "maxAge"}
    assert all(statuses == {"pass", "fail", "unknown"} for statuses in seen.values())
