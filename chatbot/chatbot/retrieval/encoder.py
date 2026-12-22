"""Encode văn bản thành vector dense + sparse. Laptop và Colab phải cùng revision và cùng cách chuẩn hóa."""

import hashlib
import math
import re
import threading
import unicodedata
from dataclasses import dataclass
from typing import Protocol

DENSE_SIZE = 1024
BGE_M3_REPO = "BAAI/bge-m3"
# Ghim commit trên Hugging Face: đổi revision thì phải encode lại toàn bộ (lệch embedding laptop ↔ Colab)
BGE_M3_REVISION = "5617a9f61b028005a4858fdac845db406aefb181"
# Chunk tối đa ~1200 ký tự (data/chunk.py) ≈ 400 token: 1024 đủ dư, ngắn hơn 8192 mặc định cho nhanh
BGE_M3_MAX_TOKENS = 1024
# FlagEmbedding chỉ đọc bản PyTorch: bỏ bản ONNX (2,3 GB) và ảnh README
BGE_M3_IGNORE = ["onnx/*", "imgs/*", "*.jpg"]
TOKEN = re.compile(r"\w+")


@dataclass(frozen=True)
class Encoded:
    dense: list[float]
    sparse: dict[int, float]


class Encoder(Protocol):
    name: str

    def encode(self, texts: list[str]) -> list[Encoded]: ...


def l2_normalize(vector: list[float]) -> list[float]:
    norm = math.sqrt(sum(value * value for value in vector))
    return [value / norm for value in vector] if norm else vector


def _token_id(token: str) -> int:
    return int.from_bytes(hashlib.blake2b(token.encode(), digest_size=4).digest(), "big")


class MockEncoder:
    """Túi từ băm: câu có từ chung thì gần nhau. Đủ để test truy xuất, không tải model."""

    name = "mock"

    def encode(self, texts: list[str]) -> list[Encoded]:
        return [self._encode_one(text) for text in texts]

    def _encode_one(self, text: str) -> Encoded:
        tokens = TOKEN.findall(unicodedata.normalize("NFC", text).lower())
        dense = [0.0] * DENSE_SIZE
        sparse: dict[int, float] = {}
        for token in tokens:
            token_id = _token_id(token)
            dense[token_id % DENSE_SIZE] += 1.0
            sparse[token_id] = sparse.get(token_id, 0.0) + 1.0
        return Encoded(dense=l2_normalize(dense), sparse=sparse)


class BgeM3Encoder:
    """bge-m3 qua FlagEmbedding (cài bằng `uv sync --extra encode`). Tải model lần đầu ~2,3 GB."""

    def __init__(self, device: str | None = None, batch_size: int = 16) -> None:
        from FlagEmbedding import BGEM3FlagModel
        from huggingface_hub import snapshot_download

        path = snapshot_download(BGE_M3_REPO, revision=BGE_M3_REVISION, ignore_patterns=BGE_M3_IGNORE)
        # fp16 chỉ nhanh trên GPU / MPS; CPU dùng fp32 cho đúng số
        self._model = BGEM3FlagModel(path, use_fp16=device not in (None, "cpu"), devices=device)
        self._batch_size = batch_size
        self.name = f"{BGE_M3_REPO}@{BGE_M3_REVISION[:12]}"
        # Lượt làm ấm và lượt chat ở hai thread: không cho cùng chạy trên một model
        self._lock = threading.Lock()

    def encode(self, texts: list[str]) -> list[Encoded]:
        with self._lock:
            output = self._model.encode(
                texts,
                batch_size=self._batch_size,
                max_length=BGE_M3_MAX_TOKENS,
                return_dense=True,
                return_sparse=True,
                return_colbert_vecs=False,
            )
        return [
            Encoded(
                dense=l2_normalize([float(value) for value in dense]),
                sparse={int(token): float(weight) for token, weight in weights.items()},
            )
            for dense, weights in zip(output["dense_vecs"], output["lexical_weights"], strict=True)
        ]
