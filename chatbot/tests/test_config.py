import pytest
from pydantic import ValidationError

from chatbot.api.app import create_app_from_env
from chatbot.config.settings import Settings, require


def test_reads_env_names(monkeypatch):
    monkeypatch.setenv("CHATBOT_KEY", "k")
    monkeypatch.setenv("CHATBOT_MODE", "live")
    monkeypatch.setenv("DATABASE_URL", "postgresql://x")
    settings = Settings()
    assert (settings.key, settings.mode, settings.database_url) == ("k", "live", "postgresql://x")


def test_defaults_to_mock(monkeypatch):
    monkeypatch.delenv("CHATBOT_MODE", raising=False)
    assert Settings().mode == "mock"


def test_unknown_mode_rejected(monkeypatch):
    monkeypatch.setenv("CHATBOT_MODE", "prod")
    with pytest.raises(ValidationError):
        Settings()


def test_require_names_missing_variable():
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        require("", "DATABASE_URL")


def test_server_needs_key(monkeypatch):
    monkeypatch.delenv("CHATBOT_KEY", raising=False)
    with pytest.raises(RuntimeError, match="CHATBOT_KEY"):
        create_app_from_env()


def test_server_live_needs_llm_model(monkeypatch):
    monkeypatch.setenv("CHATBOT_KEY", "k")
    monkeypatch.setenv("CHATBOT_MODE", "live")
    monkeypatch.setenv("LLM_MODEL", "")
    with pytest.raises(RuntimeError, match="LLM_MODEL"):
        create_app_from_env()


def test_live_options_from_env(monkeypatch):
    monkeypatch.setenv("RERANK", "bge")
    monkeypatch.setenv("LLM_JSON_MODE", "json_object")
    monkeypatch.setenv("LLM_TIMEOUT_SECONDS", "15")
    settings = Settings()
    assert (settings.rerank, settings.llm_json_mode) == ("bge", "json_object")
    assert settings.llm_timeout_seconds == 15


def test_live_defaults(monkeypatch):
    for name in ("RERANK", "LLM_JSON_MODE"):
        monkeypatch.delenv(name, raising=False)
    settings = Settings()
    assert (settings.rerank, settings.llm_json_mode) == ("none", "json_schema")


def test_rerank_candidates(monkeypatch):
    monkeypatch.delenv("RERANK_CANDIDATES", raising=False)
    assert Settings().rerank_candidates == 0
    monkeypatch.setenv("RERANK_CANDIDATES", "8")
    assert Settings().rerank_candidates == 8
    monkeypatch.setenv("RERANK_CANDIDATES", "-1")
    with pytest.raises(ValidationError):
        Settings()


def test_unknown_rerank_rejected(monkeypatch):
    monkeypatch.setenv("RERANK", "cohere")
    with pytest.raises(ValidationError):
        Settings()


def test_blank_encode_device_means_auto(monkeypatch):
    monkeypatch.setenv("ENCODE_DEVICE", "")
    assert Settings().encode_device is None


@pytest.mark.parametrize(
    "raw",
    ["team/scholarsgoRag", "https://huggingface.co/datasets/team/scholarsgoRag/", " team/scholarsgoRag "],
)
def test_hf_dataset_repo_accepts_link(monkeypatch, raw):
    monkeypatch.setenv("HF_DATASET_REPO", raw)
    assert Settings().hf_dataset_repo == "team/scholarsgoRag"
