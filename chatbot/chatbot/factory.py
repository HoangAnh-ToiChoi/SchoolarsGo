"""Nơi duy nhất chọn bản mock / live theo CHATBOT_MODE và tạo client Postgres, Qdrant, LLM."""

import psycopg
from qdrant_client import QdrantClient

from chatbot.config.settings import Settings, require
from chatbot.graph.deps import Deps
from chatbot.graph.mock import MOCK_DEPS
from chatbot.llm.client import ChatModel, OpenAICompatibleChat
from chatbot.llm.mock import MockChat, MockOllamaChat
from chatbot.llm.ollama import OllamaChat
from chatbot.retrieval.encoder import BgeM3Encoder, Encoder, MockEncoder


def make_chat_deps(settings: Settings) -> Deps:
    if settings.mode == "mock":
        return MOCK_DEPS
    raise RuntimeError("API ở CHATBOT_MODE=live làm ở Phần 2 (understand, SQL, rerank thật)")


def make_encoder(settings: Settings) -> Encoder:
    # mock không tải model: CI, máy chưa có bge-m3
    return MockEncoder() if settings.mode == "mock" else BgeM3Encoder(device=settings.encode_device)


def make_chat_model(settings: Settings) -> ChatModel:
    if settings.mode == "mock":
        return MockChat()
    model = require(settings.llm_model, "LLM_MODEL")
    return OpenAICompatibleChat(settings.llm_base_url, model, settings.llm_api_key)


def make_spike_chat(settings: Settings, model: str) -> OllamaChat | MockOllamaChat:
    # Spike T9 gọi API gốc của Ollama (num_ctx, số token phía server); mock không gọi mạng
    return MockOllamaChat(model) if settings.mode == "mock" else OllamaChat(settings.llm_base_url, model)


def make_qdrant(settings: Settings) -> QdrantClient:
    return QdrantClient(url=settings.qdrant_url)


def connect_postgres(settings: Settings) -> psycopg.Connection:
    return psycopg.connect(require(settings.database_url, "DATABASE_URL"))
