import os
from collections.abc import Mapping
from dataclasses import dataclass

# live (Ollama + Qdrant thật) thêm ở Đợt B: chưa có thì dừng ngay, không chạy nửa vời
SUPPORTED_MODES = ("mock",)
MAX_BODY_BYTES = 64_000


@dataclass(frozen=True)
class Settings:
    key: str
    mode: str = "mock"
    # Thiết kế mục 7: tối đa 3 người chờ, đầy thì Express chuyển chế độ cơ bản
    max_waiting: int = 3
    signature_max_skew_seconds: int = 60
    max_body_bytes: int = MAX_BODY_BYTES


def load_settings(env: Mapping[str, str] = os.environ) -> Settings:
    key = env.get("CHATBOT_KEY", "")
    # Laptop mở ra Internet qua ngrok: thiếu khóa thì không khởi động
    if not key:
        raise RuntimeError("Thiếu biến môi trường CHATBOT_KEY")
    mode = env.get("CHATBOT_MODE", "mock")
    if mode not in SUPPORTED_MODES:
        raise RuntimeError(f"CHATBOT_MODE={mode} chưa hỗ trợ, hiện chỉ có: {', '.join(SUPPORTED_MODES)}")
    return Settings(key=key, mode=mode)


def database_url(env: Mapping[str, str] = os.environ) -> str:
    url = env.get("DATABASE_URL", "")
    if not url:
        raise RuntimeError("Thiếu biến môi trường DATABASE_URL")
    return url


def data_mode(env: Mapping[str, str] = os.environ) -> str:
    # Lệnh dữ liệu (encode / search) đã có bản live: bge-m3 thật thay encoder giả
    mode = env.get("CHATBOT_MODE", "mock")
    if mode not in ("mock", "live"):
        raise RuntimeError(f"CHATBOT_MODE={mode} không hợp lệ (mock | live)")
    return mode
