import pytest

from app.config import Settings, load_settings
from app.rankers import build_ranker


def test_load_settings_requires_rank_key(monkeypatch):
    monkeypatch.delenv("RANK_KEY", raising=False)
    with pytest.raises(RuntimeError, match="RANK_KEY"):
        load_settings()


def test_load_settings_reads_env(monkeypatch):
    monkeypatch.setenv("RANK_KEY", "k")
    monkeypatch.setenv("RANK_MODEL", "mock")
    settings = load_settings()
    assert settings.rank_key == "k"
    assert settings.rank_model == "mock"


def test_default_ranker_is_tfidf(monkeypatch):
    """Theo bảng đo: embed không đạt ngưỡng ở spec 4.6."""
    monkeypatch.setenv("RANK_KEY", "k")
    monkeypatch.delenv("RANK_MODEL", raising=False)
    assert load_settings().rank_model == Settings(rank_key="k").rank_model == "tfidf"


def test_unknown_ranker_stops_startup():
    with pytest.raises(ValueError, match="RANK_MODEL"):
        build_ranker("khongCo")
