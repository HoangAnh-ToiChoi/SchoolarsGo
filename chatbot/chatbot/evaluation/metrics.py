"""Công thức chấm, thuần hàm. Mọi trung bình đi kèm mẫu số `n`; câu lỗi tính 0 điểm chứ không bị bỏ."""

import math
from collections.abc import Callable

from chatbot.schemas.chat import Doc

TOP = 5


def ranked_scholarships(docs: list[Doc], ignore: set[str]) -> list[str]:
    """Thứ hạng học bổng đúng như thứ tự nguồn trong prompt; ignoreIds bị rút ra trước khi tính hạng."""
    ids = dict.fromkeys(doc.scholarshipId for doc in docs if doc.scholarshipId)
    return [sid for sid in ids if sid not in ignore]


def retrieval_scores(gold: list[str], ranking: list[str]) -> dict[str, float]:
    top = ranking[:TOP]
    first = next((rank for rank, sid in enumerate(ranking[:10], start=1) if sid in gold), None)
    return {
        "hit5": float(any(sid in gold for sid in top)),
        "mrr10": 1 / first if first else 0.0,
        "recall5": len(set(gold) & set(top)) / len(set(gold)),
    }


def mean(values: list[float]) -> float | None:
    return sum(values) / len(values) if values else None


def wilson(count: int, total: int, z: float = 1.96) -> list[float]:
    """Khoảng tin cậy 95% của một tỷ lệ. Mẫu nhỏ mà 0 lỗi thì cận trên vẫn cao: 0/10 còn có thể là 28%."""
    share, spread = count / total, z * z / total
    middle = (share + spread / 2) / (1 + spread)
    half = z * math.sqrt(share * (1 - share) / total + spread / (4 * total)) / (1 + spread)
    return [max(0.0, round(middle - half, 4)), round(middle + half, 4)]


def percentile(values: list[float], q: float) -> float | None:
    """Phân vị theo hạng gần nhất: luôn là một giá trị đã đo, không nội suy khi mẫu nhỏ."""
    if not values:
        return None
    return sorted(values)[max(math.ceil(q * len(values)) - 1, 0)]


def grouped(rows: list[dict], key: Callable[[dict], str]) -> dict[str, list[dict]]:
    groups: dict[str, list[dict]] = {}
    for row in rows:
        groups.setdefault(key(row), []).append(row)
    return dict(sorted(groups.items()))


def turn_ms(understand: dict, retrieved: dict, rerank_ms: float, generated: dict) -> tuple[float, float]:
    """(tới chữ đầu, cả lượt): sql và rag chạy song song trong đồ thị nên lấy nhánh chậm hơn."""
    before = understand["ms"] + max(retrieved["sqlMs"], retrieved["ragMs"] + rerank_ms)
    return before + generated["ttftMs"], before + generated["ms"]
