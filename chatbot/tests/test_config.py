import pytest

from chatbot.config import database_url, load_settings


def test_load_settings_requires_key():
    with pytest.raises(RuntimeError, match="CHATBOT_KEY"):
        load_settings({})


def test_load_settings_defaults_to_mock():
    settings = load_settings({"CHATBOT_KEY": "k"})
    assert settings.key == "k"
    assert settings.mode == "mock"


def test_unsupported_mode_stops_startup():
    with pytest.raises(RuntimeError, match="CHATBOT_MODE=live"):
        load_settings({"CHATBOT_KEY": "k", "CHATBOT_MODE": "live"})


def test_database_url_required():
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        database_url({})
