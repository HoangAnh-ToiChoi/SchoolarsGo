"""Chạy spike cho từng model: vòng khởi động (bỏ) + các vòng đo, rồi 2 yêu cầu song song để xem xếp hàng."""

import asyncio
import time
from dataclasses import dataclass, field

import httpx
from qdrant_client import QdrantClient

from chatbot.retrieval.encoder import Encoder
from chatbot.spike.memory import MemorySampler
from chatbot.spike.turn import Clock, StreamingChat, TurnResult, run_turn

# Lệch offset để câu song song không trùng lịch sử với vòng đo (không dùng lại KV cache)
PARALLEL_OFFSET = 1000


@dataclass(frozen=True)
class SpikeConfig:
    queries: list[str]
    rounds: int = 3
    warmup: int = 1
    parallel_pairs: int = 3


@dataclass
class ModelRun:
    model: str
    info: dict = field(default_factory=dict)
    warmup: list[TurnResult] = field(default_factory=list)
    turns: list[TurnResult] = field(default_factory=list)
    parallel: list[dict] = field(default_factory=list)
    swapStartMb: float | None = None
    errors: list[str] = field(default_factory=list)


async def run_rounds(chat, encoder, qdrant, config: SpikeConfig, run: ModelRun, clock: Clock) -> None:
    for round_number in range(config.rounds):
        for index, question in enumerate(config.queries):
            offset = round_number * len(config.queries) + index
            try:
                turn = await run_turn(question, offset, encoder, qdrant, chat, round_number, clock)
            except httpx.HTTPError as error:
                # Máy swap nặng làm Ollama quá hạn: ghi lỗi, đo tiếp câu sau (cổng tính lượt lỗi là không đạt)
                run.errors.append(f"vòng {round_number} · {question}: {type(error).__name__}")
                continue
            (run.warmup if round_number < config.warmup else run.turns).append(turn)


async def run_pair(chat, encoder, qdrant, questions: tuple[str, str], offset: int, clock: Clock) -> dict:
    started = clock()
    first, second = await asyncio.gather(
        *(
            run_turn(question, offset + i, encoder, qdrant, chat, -1, clock)
            for i, question in enumerate(questions)
        )
    )
    fast, slow = sorted((first, second), key=lambda turn: turn.e2eTtftS)
    return {
        "questions": list(questions),
        "fastE2eTtftS": fast.e2eTtftS,
        "slowE2eTtftS": slow.e2eTtftS,
        "fastTotalS": fast.generation.totalS,
        "wallS": clock() - started,
        # Xếp hàng khi yêu cầu sau chỉ ra chữ đầu sau khi yêu cầu trước sinh gần xong
        "queued": slow.e2eTtftS >= 0.8 * (fast.e2eTtftS + fast.generation.totalS - fast.generation.ttftS),
    }


async def run_parallel(chat, encoder, qdrant, config: SpikeConfig, run: ModelRun, clock: Clock) -> None:
    count = len(config.queries)
    for pair in range(config.parallel_pairs):
        questions = (config.queries[(2 * pair) % count], config.queries[(2 * pair + 1) % count])
        offset = PARALLEL_OFFSET + 2 * pair
        try:
            run.parallel.append(await run_pair(chat, encoder, qdrant, questions, offset, clock))
        except httpx.HTTPError as error:
            run.errors.append(f"song song {pair}: {type(error).__name__}")


async def run_model(
    chat: StreamingChat,
    encoder: Encoder,
    qdrant: QdrantClient,
    config: SpikeConfig,
    sampler: MemorySampler | None = None,
    clock: Clock = time.perf_counter,
) -> ModelRun:
    """Model được gỡ khỏi RAM trước và sau khi đo: mỗi model đo lại từ đầu, không chồng RAM lên model sau."""
    run = ModelRun(model=chat.name)
    await chat.unload()
    if sampler:
        sampler.phase = chat.name
        run.swapStartMb = sampler.sample().get("swapUsedMb")
    await run_rounds(chat, encoder, qdrant, config, run, clock)
    run.info = await chat.info()
    if sampler:
        sampler.phase = f"{chat.name}|parallel"
    await run_parallel(chat, encoder, qdrant, config, run, clock)
    if sampler:
        sampler.phase = "idle"
    await chat.unload()
    return run


def encode_timings(
    encoder: Encoder, queries: list[str], rounds: int, clock: Clock = time.perf_counter
) -> list[float]:
    """Thời gian encode 1 câu (bước 2 của spike); câu đầu tiên là khởi động nên bỏ."""
    timings = []
    for _ in range(rounds):
        for question in queries:
            started = clock()
            encoder.encode([question])
            timings.append(clock() - started)
    return timings[1:]
