import asyncio
from typing import Protocol

from chatbot.schemas.chat import Doc

# Thiết kế mục 3: ~20 ứng viên sau RRF, giữ 4–5 đoạn đưa vào prompt
KEEP = 5
BGE_RERANKER_REPO = "BAAI/bge-reranker-v2-m3"
# Ghim commit như bge-m3: đổi revision thì điểm rerank đổi, số đo eval không so được với nhau
BGE_RERANKER_REVISION = "953dc6f6f85a1b2dbfca4c34a2796e7dde08d41e"
BGE_RERANKER_IGNORE = ["onnx/*", "imgs/*", "*.jpg"]


class Reranker(Protocol):
    async def rerank(self, query: str, docs: list[Doc]) -> list[Doc]: ...


class KeepOrderReranker:
    """Giữ thứ tự truy xuất, cắt còn KEEP đoạn: bản mock và chế độ RERANK=none (sinh bằng Ollama)."""

    async def rerank(self, query: str, docs: list[Doc]) -> list[Doc]:
        return docs[:KEEP]


class BgeReranker:
    """bge-reranker-v2-m3 qua FlagEmbedding (`uv sync --extra encode`). Tải model lần đầu ~2,3 GB."""

    def __init__(self, device: str | None = None, keep: int = KEEP, candidates: int = 0) -> None:
        from FlagEmbedding import FlagReranker
        from huggingface_hub import snapshot_download

        path = snapshot_download(
            BGE_RERANKER_REPO, revision=BGE_RERANKER_REVISION, ignore_patterns=BGE_RERANKER_IGNORE
        )
        self._model = FlagReranker(path, use_fp16=device not in (None, "cpu"), devices=device)
        self._keep = keep
        self._candidates = candidates
        self.name = f"{BGE_RERANKER_REPO}@{BGE_RERANKER_REVISION[:12]}"

    def scores(self, query: str, docs: list[Doc]) -> list[float]:
        # normalize=True: sigmoid về 0–1, để sau này đặt ngưỡng "không đủ liên quan" dễ đọc
        raw = self._model.compute_score([(query, doc.text) for doc in docs], normalize=True)
        return [float(score) for score in (raw if isinstance(raw, list) else [raw])]

    async def rerank(self, query: str, docs: list[Doc]) -> list[Doc]:
        if self._candidates:
            docs = docs[: self._candidates]
        if not docs:
            return []
        scores = await asyncio.to_thread(self.scores, query, docs)
        order = sorted(range(len(docs)), key=lambda i: scores[i], reverse=True)
        return [docs[i] for i in order[: self._keep]]
