"""Một lượt chat thật để đo.

encode câu hỏi → Qdrant hybrid top-5 → prompt (5 đoạn + 6 lượt) → Ollama stream.
"""

import time
from collections.abc import AsyncIterator, Callable
from dataclasses import asdict, dataclass
from typing import Protocol

from qdrant_client import QdrantClient

from chatbot.data.open_filter import vn_today
from chatbot.llm.client import Message
from chatbot.llm.prompt import answer_messages
from chatbot.nodes.generate import number_docs
from chatbot.retrieval.encoder import Encoder
from chatbot.retrieval.qdrant_store import hybrid_search
from chatbot.schemas.chat import ChatRequest, Doc
from chatbot.schemas.data import Chunk
from chatbot.spike.history import history_for

TOP_K = 5
NS = 1e9
Clock = Callable[[], float]


class StreamingChat(Protocol):
    name: str

    def chunks(self, messages: list[Message]) -> AsyncIterator[dict]: ...


@dataclass
class Generation:
    ttftS: float
    totalS: float
    pieces: int
    wallTps: float | None
    promptTokens: int | None
    outputTokens: int | None
    prefillS: float | None
    loadS: float | None
    serverTps: float | None
    text: str


@dataclass
class TurnResult:
    model: str
    round: int
    question: str
    encodeS: float
    searchS: float
    docs: int
    e2eTtftS: float
    generation: Generation

    def row(self) -> dict:
        flat = {key: value for key, value in asdict(self).items() if key != "generation"}
        return {**flat, **{k: v for k, v in asdict(self.generation).items() if k != "text"}}


def chunk_doc(chunk: Chunk) -> Doc:
    return Doc(
        id=chunk.chunkId,
        title=chunk.title,
        url=chunk.url,
        updatedAt=chunk.updatedAt,
        kind=chunk.kind,
        text=chunk.text,
    )


def _ns_to_s(value: int | None) -> float | None:
    return value / NS if value else None


async def measure_generation(chunks: AsyncIterator[dict], clock: Clock = time.perf_counter) -> Generation:
    """TTFT tính từ lúc gửi request tới chữ đầu tiên; token/s phía client = (số mẩu - 1) / (cuối - đầu)."""
    started = clock()
    first = last = None
    pieces = []
    final: dict = {}
    async for chunk in chunks:
        if text := chunk.get("message", {}).get("content"):
            last = clock()
            first = first if first is not None else last
            pieces.append(text)
        if chunk.get("done"):
            final = chunk
    ended = clock()
    span = (last - first) if first is not None and last is not None else 0
    eval_s = _ns_to_s(final.get("eval_duration"))
    output_tokens = final.get("eval_count")
    return Generation(
        ttftS=(first if first is not None else ended) - started,
        totalS=ended - started,
        pieces=len(pieces),
        wallTps=(len(pieces) - 1) / span if span > 0 else None,
        promptTokens=final.get("prompt_eval_count"),
        outputTokens=output_tokens,
        prefillS=_ns_to_s(final.get("prompt_eval_duration")),
        loadS=_ns_to_s(final.get("load_duration")),
        serverTps=output_tokens / eval_s if output_tokens and eval_s else None,
        text="".join(pieces),
    )


async def run_turn(
    question: str,
    offset: int,
    encoder: Encoder,
    qdrant: QdrantClient,
    chat: StreamingChat,
    round_number: int = 0,
    clock: Clock = time.perf_counter,
) -> TurnResult:
    started = clock()
    encoded = encoder.encode([question])[0]
    encoded_at = clock()
    chunks = hybrid_search(qdrant, encoded, limit=TOP_K)
    searched_at = clock()
    docs = number_docs([chunk_doc(chunk) for chunk in chunks])
    request = ChatRequest(message=question, history=history_for(offset))
    generation = await measure_generation(chat.chunks(answer_messages(request, docs, vn_today())), clock)
    return TurnResult(
        model=chat.name,
        round=round_number,
        question=question,
        encodeS=encoded_at - started,
        searchS=searched_at - encoded_at,
        docs=len(docs),
        e2eTtftS=(searched_at - started) + generation.ttftS,
        generation=generation,
    )
