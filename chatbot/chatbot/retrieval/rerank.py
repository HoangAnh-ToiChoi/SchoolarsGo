from typing import Protocol

from chatbot.schemas.chat import Doc

# Thiết kế mục 3: ~20 ứng viên sau RRF, giữ 4–5 đoạn đưa vào prompt
KEEP = 5


class Reranker(Protocol):
    async def rerank(self, query: str, docs: list[Doc]) -> list[Doc]: ...


class KeepOrderReranker:
    """Bản mock: giữ thứ tự truy xuất, cắt còn KEEP đoạn. bge-reranker-v2-m3 thêm ở Phần 2."""

    async def rerank(self, query: str, docs: list[Doc]) -> list[Doc]:
        return docs[:KEEP]
