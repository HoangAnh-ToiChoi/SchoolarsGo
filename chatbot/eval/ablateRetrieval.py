"""Ablation truy xuất trên split dev. Không gọi Groq, chỉ đọc Qdrant.

    CHATBOT_MODE=live uv run --extra encode --env-file .env python eval/ablateRetrieval.py encode
    uv run --env-file .env --with underthesea==9.5.0 python eval/ablateRetrieval.py score

`encode` nạp bge-m3 rồi lưu vector câu hỏi, cần ~3,8 GB RAM: chỉ chạy khi không có bản bge-m3 nào khác mở.
Ghi eval/results/ablation.json.
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot import factory  # noqa: E402
from chatbot.config.settings import get_settings  # noqa: E402
from chatbot.evaluation import ablation  # noqa: E402
from chatbot.evaluation.store import RunStore, read_jsonl  # noqa: E402
from chatbot.retrieval.encoder import Encoded  # noqa: E402
from chatbot.retrieval.qdrant_store import COLLECTION  # noqa: E402

QUERIES = HERE.parent / ".data/ablationQueries.json"
OUT = HERE / "results/ablation.json"
PAIRS = (
    ("dense+sparse", "dense"),
    ("dense+bm25", "dense"),
    ("dense+bm25", "dense+sparse"),
    ("reranker 20", "dense+sparse"),
)


def dev_items() -> list[dict]:
    return [i for i in read_jsonl(HERE / "goldset.jsonl") if i["split"] == "dev" and i["scholarshipIds"]]


def encode() -> None:
    # Chế độ mock dùng bộ mã hóa giả: số ra vô nghĩa mà không báo lỗi
    if get_settings().mode != "live":
        raise SystemExit("cần CHATBOT_MODE=live để dùng bge-m3 thật")
    items = dev_items()
    vectors = factory.make_encoder(get_settings()).encode([item["question"] for item in items])
    rows = {i["id"]: {"dense": v.dense, "sparse": v.sparse} for i, v in zip(items, vectors, strict=True)}
    QUERIES.write_text(json.dumps(rows), encoding="utf-8")
    print(f"{len(rows)} câu → {QUERIES}")


def stored_vectors(corpus: dict) -> dict[str, Encoded]:
    client = factory.make_qdrant(get_settings())
    points, _ = client.scroll(COLLECTION, limit=1000, with_payload=["chunkId"], with_vectors=True)
    found = {}
    for point in points:
        sparse = point.vector["sparse"]
        weights = dict(zip(sparse.indices, sparse.values, strict=True))
        found[point.payload["chunkId"]] = Encoded(dense=point.vector["dense"], sparse=weights)
    if found.keys() != corpus.keys():
        raise SystemExit("chỉ mục đã khác lượt devRaw, không so được với số reranker cũ")
    return found


def score() -> None:
    from underthesea import word_tokenize

    raw, items = RunStore(HERE / "results/devRaw"), dev_items()
    corpus, retrieved, reranked = raw.read_json("corpus.json"), raw.rows("retrieve"), raw.rows("rerank")
    saved = json.loads(QUERIES.read_text(encoding="utf-8"))
    docs = stored_vectors(corpus)
    words = {doc_id: ablation.tokens_of(doc["text"], word_tokenize) for doc_id, doc in corpus.items()}
    bm25 = ablation.Bm25(words)
    rows: dict[str, list[dict]] = {}
    same_order = same_top5 = 0
    for item in items:
        vector = saved[item["id"]]
        query = Encoded(dense=vector["dense"], sparse={int(t): w for t, w in vector["sparse"].items()})
        dense, sparse = ablation.dense_rank(query, docs), ablation.sparse_rank(query, docs)
        lexical = ablation.top(bm25.scores(ablation.tokens_of(item["question"], word_tokenize)))
        old = retrieved[item["id"]]["candidates"]
        scores = reranked[item["id"]]["scores"]
        rankings = {
            "dense": dense,
            "sparse": sparse,
            "bm25": lexical,
            "dense+sparse": ablation.fuse(dense, sparse),
            "dense+bm25": ablation.fuse(dense, lexical),
            "reranker 20": [old[i] for i in sorted(range(len(old)), key=lambda i: -scores[i])],
        }
        same_order += rankings["dense+sparse"] == old
        same_top5 += set(rankings["dense+sparse"][:5]) == set(old[:5])
        for name, ranking in rankings.items():
            rows.setdefault(name, []).append(ablation.score_item(item, ranking, corpus))
    if same_top5 < len(items) * 0.9:
        raise SystemExit(f"chỉ {same_top5}/{len(items)} câu khớp top 5 của Qdrant, không ghi số")
    report = {
        "split": "dev",
        "query": "câu gốc, không viết lại, không lọc",
        "chunks": len(corpus),
        "bm25": {"k1": ablation.K1, "b": ablation.B, "tokenizer": "underthesea 9.5.0"},
        # Bản tính trong bộ nhớ có ra đúng kết quả Qdrant của lượt devRaw không
        "matchesQdrant": {"n": len(items), "sameOrder20": same_order, "sameTop5": same_top5},
        "tables": {name: ablation.table(group) for name, group in rows.items()},
        "pairs": {f"{a} − {b}": ablation.compare_rows(rows[a], rows[b]) for a, b in PAIRS},
        "missed": {name: [r["id"] for r in group if not r["hit5"]] for name, group in rows.items()},
    }
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(report["matchesQdrant"]), json.dumps(report["missed"]))
    for name, data in report["tables"].items():
        print(name, {key: round(value, 3) for key, value in data["all"].items()})
    for name, data in report["pairs"].items():
        for metric, result in data.items():
            print(
                name,
                metric,
                {
                    k: v
                    for k, v in result.items()
                    if k in ("difference", "ci95", "better", "worse", "mcnemarP")
                },
            )


if __name__ == "__main__":
    {"encode": encode, "score": score}[sys.argv[1]]()
