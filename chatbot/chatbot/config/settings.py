"""Nơi duy nhất đọc biến môi trường (pydantic-settings). Danh sách biến: chatbot/.env.example."""

import re
from typing import Literal
from urllib.parse import urlsplit

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

COLLECTION = "scholarsgo"
Mode = Literal["mock", "live"]
RerankMode = Literal["bge", "none"]
JsonMode = Literal["json_schema", "json_object"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore", populate_by_name=True)

    # mock: không gọi Ollama, Qdrant, mạng ngoài (CI, FE / Express làm song song)
    mode: Mode = Field(default="mock", validation_alias=AliasChoices("mode", "CHATBOT_MODE"))
    key: str = Field(default="", validation_alias=AliasChoices("key", "CHATBOT_KEY"))
    database_url: str = ""
    qdrant_url: str = "http://127.0.0.1:6333"
    # Bản dữ liệu đang dùng: trống là bản đồng bộ từ Express; "v2" là schema Postgres và collection riêng
    data_version: str = Field(default="", pattern=r"^([a-z][a-z0-9]{0,15})?$")
    llm_base_url: str = "http://127.0.0.1:11434/v1"
    llm_model: str = ""
    llm_api_key: str = ""
    # json_schema (strict) khi server hỗ trợ; json_object cho model / server chỉ nhận chế độ JSON thường
    llm_json_mode: JsonMode = "json_schema"
    llm_timeout_seconds: float = 60.0
    # gpt-oss (Groq) suy luận trước khi trả lời: low + trần token để không chạm giới hạn token / phút (A7)
    llm_reasoning_effort: str = ""
    llm_max_tokens: int = 0
    # bge chỉ bật khi sinh ở Groq: cộng reranker với Ollama trên M2 8 GB sẽ swap (spike T9)
    rerank: RerankMode = "none"
    # Số ứng viên đầu (thứ tự RRF) đưa vào bge-reranker, 0 = tất cả (~20): ít hơn thì đỡ chậm trên 8 GB
    rerank_candidates: int = Field(default=0, ge=0)
    # Nhãn biến thể ghi vào turn_metrics để so A/B (ablation) trên Grafana
    chat_variant: str = "baseline"
    # syncDb --source api: gốc https của Express (không kèm /api) + khóa INTERNAL_KEY chép từ dashboard Render
    express_url: str = ""
    internal_key: str = ""
    hf_dataset_repo: str = ""
    encode_device: str | None = None
    # Giữ bge-m3 trong RAM (retrieval/warmer.py): chu kỳ (giây, 0 = tắt), thời lượng sau lượt chat cuối
    warm_interval_seconds: float = Field(default=30.0, ge=0)
    warm_window_seconds: float = Field(default=1800.0, ge=0)
    # Thiết kế mục 7: tối đa 3 người chờ, đầy thì Express chuyển chế độ cơ bản
    max_waiting: int = 3
    # Trần thời gian một lượt, tính từ lúc tới lượt chạy (không tính chờ hàng đợi). Lượt thường xong trong 5 s
    turn_timeout_seconds: float = Field(default=45.0, gt=0)
    # Trần số lượt gọi LLM trong 24 giờ của cả hệ thống, 0 = không giới hạn. 200 lượt/ngày ≈ 5 USD/tháng
    max_turns_per_day: int = Field(default=200, ge=0)
    signature_max_skew_seconds: int = 60
    max_body_bytes: int = 64_000

    @property
    def collection(self) -> str:
        return f"{COLLECTION}_{self.data_version}" if self.data_version else COLLECTION

    @field_validator("hf_dataset_repo", mode="before")
    @classmethod
    def _repo_id(cls, value: str) -> str:
        # Dán nguyên link dataset cũng được: API Hugging Face chỉ nhận "<tài khoản>/<tên>"
        return re.sub(r"^https?://huggingface\.co/(?:datasets/)?", "", (value or "").strip()).strip("/")

    @field_validator("encode_device", mode="before")
    @classmethod
    def _blank_is_none(cls, value: str | None) -> str | None:
        # Dòng "ENCODE_DEVICE=" để trống trong .env nghĩa là để FlagEmbedding tự chọn thiết bị
        return value or None


class McpSettings(BaseSettings):
    """Cấu hình riêng của MCP server, mẫu ở .env.mcp.example. Tách khỏi Settings để tiến trình có thể mở ra
    Internet không cầm khóa LLM hay tài khoản Postgres có quyền ghi."""

    model_config = SettingsConfigDict(extra="ignore", populate_by_name=True)

    database_url: str = Field(default="", validation_alias=AliasChoices("database_url", "MCP_DATABASE_URL"))
    # Role mcp_reader chỉ đọc được bản v2
    data_version: str = Field(default="v2", pattern=r"^[a-z][a-z0-9]{0,15}$")
    rank_url: str = "http://127.0.0.1:8001"
    # Trống thì recommendScholarships xếp theo hạn nộp
    rank_key: str = ""

    @field_validator("rank_url")
    @classmethod
    def _loopback_only(cls, value: str) -> str:
        # Hồ sơ người dùng đi trong request này nên không được rời máy
        parts = urlsplit(value.strip())
        plain = f"{parts.scheme}://{parts.netloc}" == value.strip().rstrip("/") and "@" not in parts.netloc
        if parts.scheme != "http" or parts.hostname not in ("127.0.0.1", "::1", "localhost") or not plain:
            raise ValueError("chỉ nhận địa chỉ loopback")
        return value.strip()

    @field_validator("rank_key")
    @classmethod
    def _header_safe(cls, value: str) -> str:
        if not value.isascii() or not value.isprintable():
            raise ValueError("khóa đi trong header HTTP nên chỉ gồm ký tự ASCII in được")
        return value.strip()


def get_settings() -> Settings:
    return Settings()


def require(value: str, env_name: str) -> str:
    if not value:
        raise RuntimeError(f"Thiếu biến môi trường {env_name}")
    return value
