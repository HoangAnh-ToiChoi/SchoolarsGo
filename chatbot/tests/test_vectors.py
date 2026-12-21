from datetime import date
from pathlib import Path

import pytest
from qdrant_client import QdrantClient

from chatbot import cli
from chatbot.data.load import StaleVectors, load_index
from chatbot.data.prepare import prepare, read_rows, write_chunks, write_report
from chatbot.data.vectors import compare_vectors, encode_chunks, read_vectors
from chatbot.retrieval.encoder import MockEncoder
from chatbot.retrieval.qdrant_store import COLLECTION, hybrid_search

FIXTURES = Path(__file__).parent / "fixtures"
TODAY = date(2026, 12, 21)


@pytest.fixture
def prepared():
    return prepare(read_rows(FIXTURES / "scholarships.sample.jsonl"), None, TODAY)


@pytest.fixture
def chunks(prepared):
    return prepared[0]


@pytest.fixture
def client():
    return QdrantClient(":memory:")


def test_mock_encoder_is_normalized_and_deterministic():
    first, second = MockEncoder().encode(["Học bổng Nhật", "Học bổng Nhật"])
    assert first == second
    assert sum(v * v for v in first.dense) == pytest.approx(1.0)
    assert len(first.dense) == 1024


def test_encode_resumes_and_reencodes_only_changed(chunks, tmp_path):
    out = tmp_path / "vectors.parquet"
    assert encode_chunks(chunks, MockEncoder(), out, batch_size=7) == len(chunks)
    assert encode_chunks(chunks, MockEncoder(), out) == 0
    changed = [chunks[0].model_copy(update={"text": "mới"}), *chunks[1:]]
    assert encode_chunks(changed, MockEncoder(), out) == 1
    assert len(read_vectors(out)) == len(chunks)


def test_load_then_hybrid_search_finds_right_chunk(chunks, tmp_path, client):
    vectors = tmp_path / "vectors.parquet"
    encode_chunks(chunks, MockEncoder(), vectors)
    assert load_index(client, chunks, vectors, None) == len(chunks)
    encoder = MockEncoder()
    cases = {
        "học bổng chính phủ Nhật Bản sinh hoạt phí": "00000000-0000-4000-8000-000000000010",
        "Erasmus Mundus châu Âu": "00000000-0000-4000-8000-000000000014",
        "MBA Singapore bán phần": "00000000-0000-4000-8000-000000000012",
    }
    for query, scholarship_id in cases.items():
        top = hybrid_search(client, encoder.encode([query])[0], limit=3)
        assert top[0].scholarshipId == scholarship_id, query
    filtered = hybrid_search(client, encoder.encode(["học phí"])[0], {"country": "Australia"})
    assert {chunk.country for chunk in filtered} == {"Australia"}


def test_load_removes_closed_scholarships(prepared, tmp_path, client):
    chunks, report = prepared
    vectors = tmp_path / "vectors.parquet"
    encode_chunks(chunks, MockEncoder(), vectors)
    load_index(client, chunks, vectors, None)
    gone = chunks[0].scholarshipId
    report_path = tmp_path / "report.json"
    write_report(report_path, report.model_copy(update={"closedIds": [*report.closedIds, gone]}))
    remaining = [chunk for chunk in chunks if chunk.scholarshipId != gone]
    load_index(client, remaining, vectors, report_path)
    assert client.count(COLLECTION).count == len(remaining)


def test_load_refuses_stale_vectors(chunks, tmp_path, client):
    vectors = tmp_path / "vectors.parquet"
    encode_chunks(chunks[:-1], MockEncoder(), vectors)
    with pytest.raises(StaleVectors):
        load_index(client, chunks, vectors, None)


def test_compare_vectors_same_encoding_is_zero(chunks, tmp_path):
    a, b = tmp_path / "a.parquet", tmp_path / "b.parquet"
    encode_chunks(chunks, MockEncoder(), a)
    encode_chunks(chunks[:5], MockEncoder(), b)
    count, worst = compare_vectors(read_vectors(a), read_vectors(b))
    assert count == 5
    assert worst < 1e-6


def test_cli_encode_load_search_in_mock(prepared, tmp_path, monkeypatch, capsys):
    chunks, report = prepared
    write_chunks(tmp_path / "chunks.parquet", chunks)
    write_report(tmp_path / "prepare.report.json", report)
    client = QdrantClient(":memory:")
    monkeypatch.setenv("CHATBOT_MODE", "mock")
    monkeypatch.setattr(cli, "qdrant_client", lambda: client)
    data = [str(tmp_path / name) for name in ("chunks.parquet", "vectors.parquet", "prepare.report.json")]
    cli.main(["encode", "--chunks", data[0], "--out", data[1]])
    cli.main(["load", "--chunks", data[0], "--vectors", data[1], "--report", data[2]])
    cli.main(["search", "Erasmus Mundus châu Âu", "--limit", "1"])
    assert "00000000-0000-4000-8000-000000000014" in capsys.readouterr().out


def test_bge_m3_encoder_converts_output(monkeypatch):
    import sys
    import types

    import huggingface_hub

    from chatbot.retrieval.encoder import BGE_M3_REVISION, BgeM3Encoder

    calls = {}

    class FakeModel:
        def __init__(self, path, use_fp16, devices):
            calls.update(path=path, use_fp16=use_fp16)

        def encode(self, texts, **options):
            calls.update(options)
            dense = [[3.0, 4.0] for _ in texts]
            return {"dense_vecs": dense, "lexical_weights": [{"17": 0.5} for _ in texts]}

    def fake_download(repo, revision):
        calls["revision"] = revision
        return "/models/bge-m3"

    monkeypatch.setitem(sys.modules, "FlagEmbedding", types.SimpleNamespace(BGEM3FlagModel=FakeModel))
    monkeypatch.setattr(huggingface_hub, "snapshot_download", fake_download)
    encoded = BgeM3Encoder(device="mps").encode(["a"])[0]
    assert encoded.dense == [0.6, 0.8]
    assert encoded.sparse == {17: 0.5}
    assert calls["revision"] == BGE_M3_REVISION
    assert calls["use_fp16"] is True
    assert calls["return_sparse"] is True
