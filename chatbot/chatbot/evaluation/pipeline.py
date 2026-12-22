"""Nối các giai đoạn: mỗi hàm nạp đúng thứ nó cần, chạy các câu còn thiếu.

Máy 8 GB: gọi mỗi giai đoạn bằng một lệnh riêng (--stages) để tiến trình thoát là nhả hết model.
"""

from functools import partial

import psycopg

from chatbot import factory
from chatbot.config.settings import Settings, require
from chatbot.evaluation.judge import judge_item
from chatbot.evaluation.quota import PacedChat
from chatbot.evaluation.runner import pending, run_stage
from chatbot.evaluation.stages import (
    context_docs,
    generate_item,
    raw_understanding,
    rerank_item,
    retrieve_item,
    understand_item,
)
from chatbot.evaluation.store import RunStore
from chatbot.llm.client import OpenAICompatibleChat
from chatbot.retrieval.rerank import BgeReranker
from chatbot.schemas.chat import Doc, Understanding


class EvalPipeline:
    def __init__(
        self, items: list[dict], store: RunStore, settings: Settings, variant: str, wait: bool, limit: int = 0
    ) -> None:
        self.items, self.store, self.settings = items, store, settings
        self.variant, self.wait = variant, wait
        # Trần số câu mỗi giai đoạn trong một lệnh (0 = hết), để không giai đoạn nào ăn hết lượt gọi
        self.limit = limit
        self.corpus = store.read_json("corpus.json")

    def _after(self, stage: str) -> list[dict]:
        done = self.store.rows(stage)
        return [item for item in self.items if item["id"] in done]

    def _understanding(self, item: dict) -> Understanding:
        return Understanding(**self.store.rows("understand")[item["id"]]["understanding"])

    def _docs(self, item: dict) -> list[Doc]:
        retrieved = self.store.rows("retrieve")[item["id"]]
        scores = self.store.rows("rerank").get(item["id"], {}).get("scores")
        return context_docs(retrieved, scores, self.variant, self.corpus)

    async def understand(self, chat: PacedChat | None) -> None:
        async def job(item: dict) -> dict:
            return raw_understanding(item) if chat is None else await understand_item(item, chat)

        await run_stage(self.items, self.store, "understand", job, self.wait, limit=self.limit)

    async def retrieve(self) -> None:
        ready = self._after("understand")
        if not pending(ready, self.store, "retrieve"):
            return
        encoder, qdrant = factory.make_encoder(self.settings), factory.make_qdrant(self.settings)
        connect = partial(psycopg.connect, require(self.settings.database_url, "DATABASE_URL"))
        # Lần đầu gánh thời gian nạp trọng số lên GPU: chạy nháp để số đo là lúc model đã ấm
        encoder.encode(["khởi động"])

        async def job(item: dict) -> dict:
            return await retrieve_item(item, self._understanding(item), encoder, qdrant, connect)

        await run_stage(ready, self.store, "retrieve", job, self.wait)

    async def rerank(self) -> None:
        ready = self._after("retrieve")
        if not pending(ready, self.store, "rerank"):
            return
        reranker = BgeReranker(device=self.settings.encode_device)
        reranker.scores("khởi động", [Doc(**next(iter(self.corpus.values())))])

        async def job(item: dict) -> dict:
            candidates = self.store.rows("retrieve")[item["id"]]["candidates"]
            docs = [Doc(**self.corpus[doc_id]) for doc_id in candidates]
            return rerank_item(item["id"], self._understanding(item).rewrittenVi, docs, reranker)

        await run_stage(ready, self.store, "rerank", job, self.wait)

    async def generate(self, chat: PacedChat) -> None:
        ready = self._after("retrieve" if self.variant == "none" else "rerank")

        async def job(item: dict) -> dict:
            return await generate_item(item, self._understanding(item).intent, self._docs(item), chat)

        def failed(item: dict, error: str) -> dict:
            zero = {"ttftMs": 0.0, "ms": 0.0, "rateLimited": 0, "tokens": [0, 0]}
            return {"id": item["id"], "answer": "", "canned": False, "error": error, **zero}

        await run_stage(ready, self.store, "generate", job, self.wait, failed, self.limit)

    async def judge(self, chat: PacedChat) -> None:
        answers = self.store.rows("generate")
        # Câu mẫu cố định và lượt lỗi không cần giám khảo: điểm suy ra được bằng luật (score.py)
        ready = [
            item
            for item in self._after("generate")
            if not answers[item["id"]]["canned"] and not answers[item["id"]]["error"]
        ]

        async def job(item: dict) -> dict:
            return await judge_item(item, answers[item["id"]]["answer"], self._docs(item), chat)

        await run_stage(ready, self.store, "judge", job, self.wait)


def make_judge_chat(settings: Settings, model: str) -> PacedChat:
    # temperature 0: chấm lại cùng một câu ra điểm gần như nhau
    options = {"temperature": 0, "max_completion_tokens": 2500}
    chat = OpenAICompatibleChat(settings.llm_base_url, model, settings.llm_api_key, options=options)
    return PacedChat(chat)
