"""Dựng Deps live không gọi mạng, không tải model: encoder / reranker thật được thay bằng bản giả."""

import sys
import types

import huggingface_hub
import pytest

from chatbot import factory
from chatbot.config.settings import Settings
from chatbot.llm.client import OpenAICompatibleChat
from chatbot.retrieval.encoder import MockEncoder
from chatbot.retrieval.rerank import BGE_RERANKER_REVISION, BgeReranker, KeepOrderReranker
from chatbot.schemas.chat import Doc

LIVE = {"mode": "live", "llm_model": "llama3.2:3b", "database_url": "postgresql://x"}


def doc(name: str) -> Doc:
    return Doc(id=name, title=name, url=f"/{name}", kind="handbook", text=f"nội dung {name}")


def test_live_deps_build_without_network(monkeypatch):
    monkeypatch.setattr(factory, "make_encoder", lambda settings: MockEncoder())
    deps = factory.make_chat_deps(Settings(**LIVE, llm_timeout_seconds=5))
    assert deps.model == "llama3.2:3b"


def test_live_deps_need_database_url(monkeypatch):
    monkeypatch.setattr(factory, "make_encoder", lambda settings: MockEncoder())
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        factory.make_chat_deps(Settings(**{**LIVE, "database_url": ""}))


def test_chat_model_uses_timeout():
    chat = factory.make_chat_model(Settings(**LIVE, llm_timeout_seconds=7))
    assert isinstance(chat, OpenAICompatibleChat)
    assert chat._client.timeout.read == 7


def test_make_reranker_by_setting(monkeypatch):
    assert isinstance(factory.make_reranker(Settings(mode="live", rerank="none")), KeepOrderReranker)
    assert isinstance(factory.make_reranker(Settings(mode="mock", rerank="bge")), KeepOrderReranker)
    monkeypatch.setattr(factory, "BgeReranker", lambda device, candidates: ("bge", device, candidates))
    settings = Settings(mode="live", rerank="bge", encode_device="mps")
    assert factory.make_reranker(settings) == ("bge", "mps", 0)
    settings = Settings(mode="live", rerank="bge", rerank_candidates=8)
    assert factory.make_reranker(settings) == ("bge", None, 8)


@pytest.mark.anyio
async def test_bge_reranker_sorts_by_score(monkeypatch):
    calls = {}

    class FakeReranker:
        def __init__(self, path, use_fp16, devices):
            calls.update(path=path, use_fp16=use_fp16)

        def compute_score(self, pairs, normalize):
            calls.update(pairs=pairs, normalize=normalize)
            return [0.1, 0.9, 0.5][: len(pairs)]

    def fake_download(repo, revision, ignore_patterns=None):
        calls.update(repo=repo, revision=revision)
        return "/models/reranker"

    monkeypatch.setitem(sys.modules, "FlagEmbedding", types.SimpleNamespace(FlagReranker=FakeReranker))
    monkeypatch.setattr(huggingface_hub, "snapshot_download", fake_download)
    reranker = BgeReranker(device="cpu", keep=2)
    ranked = await reranker.rerank("hạn nộp", [doc("a"), doc("b"), doc("c")])
    assert [d.id for d in ranked] == ["b", "c"]
    assert calls["pairs"][0] == ("hạn nộp", "nội dung a")
    assert calls["normalize"] is True
    assert calls["revision"] == BGE_RERANKER_REVISION
    assert calls["use_fp16"] is False
    assert await reranker.rerank("x", []) == []


@pytest.mark.anyio
async def test_bge_reranker_scores_only_first_candidates(monkeypatch):
    seen = []

    class FakeReranker:
        def __init__(self, path, use_fp16, devices):
            pass

        def compute_score(self, pairs, normalize):
            seen.extend(text for _, text in pairs)
            return [float(i) for i in range(len(pairs))]

    monkeypatch.setitem(sys.modules, "FlagEmbedding", types.SimpleNamespace(FlagReranker=FakeReranker))
    monkeypatch.setattr(huggingface_hub, "snapshot_download", lambda *args, **kwargs: "/models/reranker")
    reranker = BgeReranker(device="cpu", keep=2, candidates=3)
    ranked = await reranker.rerank("q", [doc(name) for name in "abcde"])
    assert seen == ["nội dung a", "nội dung b", "nội dung c"]
    assert [d.id for d in ranked] == ["c", "b"]


def test_rerank_none_never_loads_the_reranker_model(monkeypatch):
    def load(*args, **kwargs):
        raise AssertionError("RERANK=none không được nạp bge-reranker")

    monkeypatch.setattr(factory, "make_encoder", lambda settings: MockEncoder())
    monkeypatch.setattr(factory, "BgeReranker", load)
    factory.make_chat_deps(Settings(**LIVE, rerank="none"))
    # Cùng đường dựng Deps nhưng bật reranker thì có nạp: test trên không đạt nhờ bỏ sót nhánh
    with pytest.raises(AssertionError, match="bge-reranker"):
        factory.make_chat_deps(Settings(**LIVE, rerank="bge"))
