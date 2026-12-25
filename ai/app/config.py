import os
from dataclasses import dataclass

MAX_BODY_BYTES = 1_000_000


@dataclass(frozen=True)
class Settings:
    rank_key: str
    rank_model: str = "mock"
    max_body_bytes: int = MAX_BODY_BYTES


def load_settings() -> Settings:
    rank_key = os.environ.get("RANK_KEY", "")
    # Space công khai: thiếu khóa thì dừng luôn, không mở route cho ai cũng gọi được
    if not rank_key:
        raise RuntimeError("Thiếu biến môi trường RANK_KEY")
    rank_model = os.environ.get("RANK_MODEL", "mock")
    return Settings(rank_key=rank_key, rank_model=rank_model)
