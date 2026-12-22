import pytest

from chatbot.evaluation import ablation
from chatbot.retrieval.encoder import Encoded


def doc(doc_id: str, owner: str) -> dict:
    return {
        "id": doc_id, "title": "t", "url": "/x", "updatedAt": "2026-12-01T00:00:00Z",
        "kind": "scholarship", "text": "", "scholarshipId": owner,
    }  # fmt: skip


def test_tokens_drop_punctuation_and_normalize():
    assert ablation.tokens_of("Học bổng , IELTS 6.5 ?", str.split) == ["học", "bổng", "ielts", "6.5"]


def test_bm25_prefers_rare_words_and_short_docs():
    bm25 = ablation.Bm25({"a": ["học", "bổng", "úc"], "b": ["học", "bổng"], "c": ["học"] * 9})
    scores = bm25.scores(["úc", "học"])
    assert ablation.top(scores)[0] == "a"
    assert scores["b"] < scores["a"]
    assert bm25.scores(["không"]) == {}


def test_bm25_matches_a_hand_computed_value():
    # idf = ln(1 + 1,5/1,5) = ln 2; tf = 1, độ dài đúng bằng trung bình nên hệ số tf = 1
    assert ablation.Bm25({"a": ["x"], "b": ["y"]}).scores(["x"]) == {"a": pytest.approx(0.693147, abs=1e-6)}


def test_dense_sparse_ranking_and_fusion():
    docs = {
        "a": Encoded(dense=[1.0, 0.0], sparse={1: 0.5}),
        "b": Encoded(dense=[0.6, 0.8], sparse={2: 1.0}),
    }
    query = Encoded(dense=[1.0, 0.0], sparse={2: 1.0})
    dense, sparse = ablation.dense_rank(query, docs), ablation.sparse_rank(query, docs)
    assert (dense, sparse) == (["a", "b"], ["b"])
    assert ablation.fuse(dense, sparse) == ["b", "a"]


def test_score_uses_five_docs_for_hit_and_twenty_for_recall():
    corpus = {f"d{i}": doc(f"d{i}", f"s{i}") for i in range(8)}
    item = {"id": "g1", "kind": "list", "scholarshipIds": ["s2", "s7"], "ignoreIds": ["s0"]}
    row = ablation.score_item(item, [f"d{i}" for i in range(8)], corpus)
    # s0 bị bỏ nên s2 đứng thứ 2; s7 ngoài 5 đoạn nhưng nằm trong 20 ứng viên
    assert (row["hit5"], row["mrr10"], row["recall20"]) == (1.0, 0.5, 1.0)
