from chatbot.cli.main import main
from chatbot.data.load import load_index
from chatbot.data.vectors import encode_chunks
from chatbot.retrieval.encoder import MockEncoder
from chatbot.retrieval.fusion import rrf_fuse
from chatbot.retrieval.qdrant_store import search_many
from tests.conftest import fixture_id


def test_rrf_rewards_agreement():
    assert rrf_fuse([["a", "b", "c"], ["b", "a", "d"], ["b"]]) == ["b", "a", "c", "d"]


def test_rrf_ties_keep_first_seen_order():
    assert rrf_fuse([["x"], ["y"]]) == ["x", "y"]


def test_search_many_fuses_several_queries(chunks, tmp_path, client):
    vectors = tmp_path / "vectors.parquet"
    encode_chunks(chunks, MockEncoder(), vectors)
    load_index(client, chunks, vectors, None)
    queries = MockEncoder().encode(["học bổng Nhật Bản", "Japan government scholarship sinh hoạt phí"])
    top = search_many(client, queries, limit=2)
    assert top[0].scholarshipId == fixture_id("10")
    assert len(top) == 2


def test_cli_llm_in_mock(monkeypatch, capsys):
    monkeypatch.setenv("CHATBOT_MODE", "mock")
    main(["llm", "Hạn nộp Chevening?"])
    out = capsys.readouterr().out
    assert "Đây là câu trả lời mẫu dựa trên 0 đoạn tài liệu" in out
    assert "tới chữ đầu" in out
