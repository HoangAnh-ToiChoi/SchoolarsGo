"""AC-16 (bộ hồ sơ) và AC-17 (công thức): không cần nhãn thật. Nhãn thật và trang gán nhãn kiểm tay."""

import json
import subprocess
import sys
from pathlib import Path

import pytest

AI = Path(__file__).resolve().parents[2]
METHODS = ("mock", "tfidf", "embed", "rules")
PROFILES = [f"p{number:02d}" for number in range(1, 11)]


def test_ac16_ten_profiles():
    profiles = json.loads((AI / "experiments" / "profiles.json").read_text(encoding="utf-8"))
    assert len(profiles) == 10
    assert len({profile["id"] for profile in profiles}) == 10


def hits(good: int, shown: int = 5) -> list[str]:
    """`good` bản phù hợp (yes-…) trong `shown` kết quả."""
    return [f"yes-{n}" for n in range(good)] + [f"no-{n}" for n in range(shown - good)]


def report(folder: Path, top5: dict, labels: dict | None = None) -> subprocess.CompletedProcess:
    if labels is None:
        one = {f"yes-{n}": True for n in range(5)} | {f"no-{n}": False for n in range(5)}
        labels = dict.fromkeys(PROFILES, one)
    (folder / "top5.json").write_text(json.dumps(top5), encoding="utf-8")
    (folder / "labels.json").write_text(json.dumps(labels), encoding="utf-8")
    command = [sys.executable, "experiments/report.py", "--top5", str(folder / "top5.json")]
    command += ["--labels", str(folder / "labels.json")]
    return subprocess.run(command, cwd=AI, capture_output=True, text=True, timeout=60)


def decide(folder: Path, rules: list[int], embed: list[int]) -> dict:
    top5 = {
        "mock": {profile: hits(1) for profile in PROFILES},
        "tfidf": {profile: hits(2) for profile in PROFILES},
        "embed": {profile: hits(good) for profile, good in zip(PROFILES, embed, strict=True)},
        "rules": {profile: hits(good) for profile, good in zip(PROFILES, rules, strict=True)},
    }
    done = report(folder, top5)
    assert done.returncode == 0, done.stderr[-400:]
    return json.loads(done.stdout)


def test_ac17_precision_per_profile_and_mean(tmp_path):
    result = decide(tmp_path, rules=[2] * 10, embed=[5, 4, 3, 2, 5, 4, 3, 2, 5, 4])
    assert result["precision"].keys() == set(METHODS)
    assert result["precision"]["embed"]["p02"] == pytest.approx(0.8)
    assert result["mean"]["embed"] == pytest.approx(0.74)
    assert result["mean"]["rules"] == pytest.approx(0.4)


def test_ac17_fewer_than_five_results_still_divide_by_five(tmp_path):
    top5 = {method: {profile: hits(2, shown=2) for profile in PROFILES} for method in METHODS}
    top5["mock"]["p01"] = []
    result = json.loads(report(tmp_path, top5).stdout)
    assert result["precision"]["tfidf"]["p01"] == pytest.approx(0.4)
    assert result["precision"]["mock"]["p01"] == 0


@pytest.mark.parametrize(
    ("rules", "embed", "expected"),
    [
        # Hơn đúng 0,1: "ít nhất 0,1" nên đạt. Tính bằng số thực thì 0.6 - 0.5 nhỏ hơn 0.1
        ([2, 3] * 5, [3, 3] * 5, "embed"),
        # Hơn 0,08
        ([2] * 10, [3] * 4 + [2] * 6, "tfidf"),
        # Một hồ sơ kém đúng 0,2: "không quá 0,2" nên vẫn đạt
        ([3] * 10, [2] + [4] * 9, "embed"),
        # Một hồ sơ kém 0,4 dù trung bình hơn nhiều
        ([3] * 10, [1] + [5] * 9, "tfidf"),
        ([3] * 10, [3] * 10, "tfidf"),
    ],
)
def test_ac17_default_follows_the_rule(tmp_path, rules, embed, expected):
    assert decide(tmp_path, rules, embed)["default"] == expected


def test_ac17_missing_labels_are_refused(tmp_path):
    """Thiếu nhãn thì không được lặng lẽ tính là không phù hợp."""
    top5 = {method: {profile: hits(2) for profile in PROFILES} for method in METHODS}
    top5["embed"]["p03"] = ["chua-gan-nhan", *hits(2, shown=4)]
    done = report(tmp_path, top5)
    assert done.returncode != 0
    assert "chua-gan-nhan" in done.stderr
