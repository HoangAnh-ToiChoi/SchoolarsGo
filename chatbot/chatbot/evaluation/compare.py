"""So hai lượt theo cặp từng câu: McNemar chính xác cho điểm 0/1, bootstrap cho hiệu trung bình."""

import random
from math import comb

BOOTSTRAP = 10_000
SEED = 20261222


def mcnemar_p(better: int, worse: int) -> float:
    """Kiểm định hai phía trên các câu hai hệ thống khác nhau (nhị thức p = 0,5)."""
    n = better + worse
    if not n:
        return 1.0
    return min(1.0, 2 * sum(comb(n, k) for k in range(min(better, worse) + 1)) / 2**n)


def bootstrap_ci(differences: list[float], rounds: int = BOOTSTRAP) -> tuple[float, float]:
    """Khoảng tin cậy 95% (percentile) của hiệu trung bình, lấy mẫu lại theo câu hỏi. Seed cố định."""
    rng, n = random.Random(SEED), len(differences)
    means = sorted(sum(rng.choices(differences, k=n)) / n for _ in range(rounds))
    return means[int(0.025 * rounds)], means[int(0.975 * rounds) - 1]


def paired(first: dict[str, float], second: dict[str, float]) -> dict | None:
    """Hiệu = first − second, chỉ trên câu cả hai cùng có điểm; `onlyOne` là số câu bị thiếu điểm một bên."""
    ids = sorted(first.keys() & second.keys())
    if not ids:
        return None
    differences = [first[i] - second[i] for i in ids]
    low, high = bootstrap_ci(differences)
    result = {
        "n": len(ids),
        "onlyOne": len(first.keys() ^ second.keys()),
        "first": sum(first[i] for i in ids) / len(ids),
        "second": sum(second[i] for i in ids) / len(ids),
        "difference": sum(differences) / len(ids),
        "ci95": [low, high],
        "better": sum(d > 0 for d in differences),
        "worse": sum(d < 0 for d in differences),
    }
    if all(value in (0.0, 1.0) for scores in (first, second) for value in scores.values()):
        result["mcnemarP"] = mcnemar_p(result["better"], result["worse"])
    return result
