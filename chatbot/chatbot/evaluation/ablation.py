"""Ablation truy xuất (thiết kế mục 10.3): so cách xếp hạng trên cùng bộ chunk, tính chính xác trong bộ nhớ.

Không ghi gì vào Qdrant của chatbot. Truy bằng câu gốc như lượt `devRaw`, gộp RRF cùng công thức với Qdrant.
"""

import math
import unicodedata
from collections import Counter
from collections.abc import Callable

from chatbot.evaluation.compare import paired
from chatbot.evaluation.metrics import grouped, mean, ranked_scholarships, retrieval_scores
from chatbot.retrieval.encoder import Encoded
from chatbot.retrieval.fusion import rrf_fuse
from chatbot.schemas.chat import Doc

CANDIDATES, KEEP = 20, 5
# Giá trị mặc định thường dùng (Lucene), không chỉnh theo dev
K1, B = 1.2, 0.75
# Qdrant đánh hạng RRF từ 0, `rrf_fuse` từ 1: trừ 1 để ra cùng điểm
QDRANT_RRF_K = 59
METRICS = ("hit5", "mrr10", "recall20")

Ranker = Callable[[str], list[str]]


def tokens_of(text: str, segment: Callable[[str], list[str]]) -> list[str]:
    """Tách từ tiếng Việt rồi viết thường; bỏ token chỉ có dấu câu."""
    words = segment(unicodedata.normalize("NFC", text))
    return [word.lower() for word in words if any(char.isalnum() for char in word)]


class Bm25:
    def __init__(self, docs: dict[str, list[str]]) -> None:
        self._counts = {doc_id: Counter(words) for doc_id, words in docs.items()}
        self._sizes = {doc_id: len(words) for doc_id, words in docs.items()}
        self._average = sum(self._sizes.values()) / len(docs)
        seen = Counter(word for counts in self._counts.values() for word in counts)
        self._idf = {word: math.log(1 + (len(docs) - n + 0.5) / (n + 0.5)) for word, n in seen.items()}

    def scores(self, query: list[str]) -> dict[str, float]:
        """Chỉ trả đoạn có ít nhất một từ chung với câu hỏi."""
        found = {}
        for doc_id, counts in self._counts.items():
            norm = K1 * (1 - B + B * self._sizes[doc_id] / self._average)
            total = sum(
                self._idf[word] * counts[word] * (K1 + 1) / (counts[word] + norm)
                for word in query
                if word in counts
            )
            if total:
                found[doc_id] = total
        return found


def top(scores: dict[str, float]) -> list[str]:
    # Điểm bằng nhau thì xếp theo id để chạy lại ra cùng kết quả
    return sorted(scores, key=lambda doc_id: (-scores[doc_id], doc_id))[:CANDIDATES]


def dense_rank(query: Encoded, docs: dict[str, Encoded]) -> list[str]:
    return top(
        {i: sum(a * b for a, b in zip(query.dense, doc.dense, strict=True)) for i, doc in docs.items()}
    )


def sparse_rank(query: Encoded, docs: dict[str, Encoded]) -> list[str]:
    scores = {i: sum(w * doc.sparse.get(t, 0.0) for t, w in query.sparse.items()) for i, doc in docs.items()}
    return top({doc_id: score for doc_id, score in scores.items() if score > 0})


def fuse(*rankings: list[str]) -> list[str]:
    return rrf_fuse(rankings, k=QDRANT_RRF_K)[:CANDIDATES]


def score_item(item: dict, ranking: list[str], corpus: dict[str, dict]) -> dict:
    """hit@5 và MRR trên 5 đoạn đưa vào prompt (như eval chính); recall@20 trên 20 ứng viên."""
    ignore, gold = set(item.get("ignoreIds", [])), item["scholarshipIds"]
    docs = [Doc(**corpus[doc_id]) for doc_id in ranking]
    scores = retrieval_scores(gold, ranked_scholarships(docs[:KEEP], ignore))
    pool = set(ranked_scholarships(docs, ignore))
    return {
        "id": item["id"],
        "kind": item["kind"],
        "hit5": scores["hit5"],
        "mrr10": scores["mrr10"],
        "recall20": len(set(gold) & pool) / len(set(gold)),
    }


def table(rows: list[dict]) -> dict:
    def average(group: list[dict]) -> dict:
        return {"n": len(group), **{name: mean([row[name] for row in group]) for name in METRICS}}

    kinds = grouped(rows, lambda row: row["kind"])
    return {"all": average(rows), "byKind": {kind: average(group) for kind, group in kinds.items()}}


def compare_rows(first: list[dict], second: list[dict]) -> dict:
    return {
        name: paired({r["id"]: r[name] for r in first}, {r["id"]: r[name] for r in second})
        for name in METRICS
    }
