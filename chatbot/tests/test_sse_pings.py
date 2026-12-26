"""Dòng ping giữ kết nối: có khi im lặng, không đổi sự kiện, không làm mất số đo, dừng được khi khách ngắt."""

import asyncio

import pytest

from chatbot.api import app as app_module
from chatbot.api.sse import PING, with_pings
from tests.conftest import CONTRACTS, make_app
from tests.test_api import contract_text, post_chat

pytestmark = pytest.mark.anyio


async def test_pings_fill_silence_only():
    async def chunks():
        yield "a"
        await asyncio.sleep(0.12)
        yield "b"

    received = [chunk async for chunk in with_pings(chunks(), seconds=0.05)]
    assert received == ["a", PING, PING, "b"]


async def test_closing_early_cleans_up_the_source():
    cleaned = asyncio.Event()

    async def chunks():
        try:
            yield "a"
            await asyncio.sleep(30)
        finally:
            cleaned.set()

    stream = with_pings(chunks(), seconds=5)
    assert await anext(stream) == "a"
    await stream.aclose()
    await asyncio.wait_for(cleaned.wait(), timeout=1)


async def test_slow_turn_keeps_contract_and_metrics(monkeypatch):
    monkeypatch.setattr(app_module, "with_pings", lambda chunks: with_pings(chunks, seconds=0.02))
    recorded = []

    async def slow_rerank(understanding, docs):
        await asyncio.sleep(0.1)
        return docs

    async def record_turn(request, metrics):
        recorded.append(metrics)

    app = make_app(rerank=slow_rerank, record_turn=record_turn)
    response = await post_chat(app, (CONTRACTS / "chatRequest.json").read_bytes())
    assert PING in response.text
    assert response.text.replace(PING, "") == contract_text("sse.ai.txt")
    assert len(recorded) == 1 and recorded[0].error_code is None
    assert len(app.state.queue) == 0
