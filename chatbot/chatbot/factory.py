"""Nơi duy nhất chọn bản mock / live theo CHATBOT_MODE và tạo client Postgres, Qdrant, LLM."""

from collections.abc import Callable
from functools import partial

import psycopg
from qdrant_client import QdrantClient

from chatbot.config.settings import McpSettings, Settings, require
from chatbot.graph.deps import Deps
from chatbot.graph.live import LiveParts, build_live_deps
from chatbot.graph.mock import MOCK_DEPS
from chatbot.llm.client import ChatModel, OpenAICompatibleChat
from chatbot.llm.mock import MockChat, MockOllamaChat
from chatbot.llm.ollama import OllamaChat
from chatbot.retrieval.encoder import BgeM3Encoder, Encoder, MockEncoder
from chatbot.retrieval.rerank import BgeReranker, KeepOrderReranker, Reranker

CONNECT_TIMEOUT = 5


def make_chat_deps(settings: Settings) -> Deps:
    if settings.mode == "mock":
        return MOCK_DEPS
    # Kiểm biến bắt buộc trước khi nạp model (bge-m3 ~2,3 GB): thiếu thì báo ngay, không chờ tải
    chat = make_chat_model(settings)
    connect = connector(settings, connect_timeout=CONNECT_TIMEOUT)
    parts = LiveParts(
        chat=chat,
        encoder=make_encoder(settings),
        qdrant=make_qdrant(settings),
        reranker=make_reranker(settings),
        connect=connect,
        collection=settings.collection,
        variant=settings.chat_variant,
        warm_interval=settings.warm_interval_seconds,
        warm_window=settings.warm_window_seconds,
        max_turns_per_day=settings.max_turns_per_day,
    )
    return build_live_deps(parts)


def make_encoder(settings: Settings) -> Encoder:
    # mock không tải model: CI, máy chưa có bge-m3
    return MockEncoder() if settings.mode == "mock" else BgeM3Encoder(device=settings.encode_device)


def make_reranker(settings: Settings) -> Reranker:
    if settings.mode == "mock" or settings.rerank == "none":
        return KeepOrderReranker()
    return BgeReranker(device=settings.encode_device, candidates=settings.rerank_candidates)


def make_chat_model(settings: Settings) -> ChatModel:
    if settings.mode == "mock":
        return MockChat()
    model = require(settings.llm_model, "LLM_MODEL")
    return OpenAICompatibleChat(
        settings.llm_base_url,
        model,
        settings.llm_api_key,
        timeout=settings.llm_timeout_seconds,
        json_mode=settings.llm_json_mode,
        options=llm_options(settings),
    )


def llm_options(settings: Settings) -> dict:
    """Tham số thêm vào mọi lần gọi LLM; để trống thì không gửi (Ollama không hiểu reasoning_effort)."""
    options: dict = {}
    if settings.llm_reasoning_effort:
        options["reasoning_effort"] = settings.llm_reasoning_effort
    if settings.llm_max_tokens:
        options["max_completion_tokens"] = settings.llm_max_tokens
    return options


def make_spike_chat(settings: Settings, model: str) -> OllamaChat | MockOllamaChat:
    # Spike T9 gọi API gốc của Ollama (num_ctx, số token phía server); mock không gọi mạng
    return MockOllamaChat(model) if settings.mode == "mock" else OllamaChat(settings.llm_base_url, model)


def make_qdrant(settings: Settings) -> QdrantClient:
    return QdrantClient(url=settings.qdrant_url)


def connector(settings: Settings | McpSettings, **options) -> Callable[[], psycopg.Connection]:
    """Hàm mở kết nối đúng bản dữ liệu: bảng của bản đó đứng trước, số đo và nhật ký vẫn ở schema chung."""
    if settings.data_version:
        extra = options.get("options", "")
        options["options"] = f"{extra} -c search_path={settings.data_version},public".strip()
    return partial(psycopg.connect, require(settings.database_url, "DATABASE_URL"), **options)


def connect_postgres(settings: Settings) -> psycopg.Connection:
    return connector(settings)()
