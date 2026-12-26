"""Giữ ấm model encode: khi nào chạy, khi nào bỏ qua, và /health chỉ làm ấm khi Express ký."""

import asyncio
import dataclasses
import threading

import httpx
import pytest

from chatbot import factory
from chatbot.api.app import create_app
from chatbot.config.settings import Settings
from chatbot.graph.mock import MOCK_DEPS
from chatbot.retrieval.encoder import MockEncoder
from chatbot.retrieval.warmer import Warmer
from tests.conftest import KEY, NOW, signed_headers

pytestmark = pytest.mark.anyio


class Clock:
    now = 1000.0

    def __call__(self) -> float:
        return self.now


def make_warmer(encode=None, interval: float = 30, window: float = 1800):
    calls, clock = [], Clock()
    return Warmer(encode or calls.append, interval, window, clock), calls, clock


async def finish(warmer: Warmer) -> None:
    await warmer._task


async def test_request_is_rate_limited():
    warmer, calls, clock = make_warmer()
    assert warmer.request() is True
    await finish(warmer)
    clock.now += 29
    assert warmer.request() is False
    clock.now += 1
    assert warmer.request() is True
    await finish(warmer)
    assert len(calls) == 2


async def test_request_never_stacks_or_cuts_in_front_of_a_chat():
    release = threading.Event()
    warmer, _, clock = make_warmer(encode=lambda texts: release.wait(5))
    assert warmer.request() is True
    clock.now += 60
    assert warmer.request() is False
    release.set()
    await finish(warmer)
    warmer.is_busy = lambda: True
    assert warmer.request() is False


async def test_failure_does_not_escape():
    def broken(texts):
        raise RuntimeError("MPS")

    warmer, _, _ = make_warmer(encode=broken)
    warmer.request()
    await finish(warmer)


async def test_loop_only_runs_in_the_window_after_a_chat(monkeypatch):
    warmer, calls, clock = make_warmer(interval=30, window=100)

    async def tick(seconds):
        if clock.now >= 1300:
            raise asyncio.CancelledError
        clock.now += seconds
        if warmer._task:
            await warmer._task

    monkeypatch.setattr("chatbot.retrieval.warmer.asyncio.sleep", tick)
    with pytest.raises(asyncio.CancelledError):
        await warmer.run()
    # Chỉ có lượt làm ấm lúc khởi động, không có chat thì không lặp
    assert len(calls) == 1
    calls.clear()
    clock.now, warmer._last_warm = 1000.0, 999.0
    warmer.note_chat()
    with pytest.raises(asyncio.CancelledError):
        await warmer.run()
    # 30, 60, 90 giây sau lượt chat; từ giây 120 trở đi đã hết thời lượng
    assert len(calls) == 3


def app_with(warmer):
    deps = dataclasses.replace(MOCK_DEPS, warmer=warmer)
    return create_app(Settings(key=KEY), deps=deps, clock=lambda: NOW)


async def call(app, method: str, path: str, **options) -> httpx.Response:
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        return await client.request(method, path, **options)


@pytest.mark.parametrize(
    ("headers", "warmed"),
    [
        ({}, 0),
        ({**signed_headers(b""), "x-signature": "0" * 64}, 0),
        (signed_headers(b"", timestamp=NOW - 61), 0),
        (signed_headers(b""), 1),
    ],
)
async def test_health_warms_only_when_signed(headers, warmed):
    warmer, calls, _ = make_warmer()
    response = await call(app_with(warmer), "GET", "/health", headers=headers)
    assert (response.status_code, response.json()["ok"]) == (200, True)
    if warmer._task:
        await finish(warmer)
    assert len(calls) == warmed


async def test_health_answers_while_warming():
    release = threading.Event()
    warmer, _, _ = make_warmer(encode=lambda texts: release.wait(5))
    response = await asyncio.wait_for(
        call(app_with(warmer), "GET", "/health", headers=signed_headers(b"")), timeout=1
    )
    assert response.status_code == 200 and not warmer._task.done()
    release.set()
    await finish(warmer)


async def test_chat_opens_the_window_and_blocks_warming():
    warmer, _, _ = make_warmer()
    app = app_with(warmer)
    ticket = app.state.queue.join()
    assert warmer.request() is False
    await app.state.queue.leave(ticket)
    assert not warmer._in_window()
    body = b'{"message": "xin ch\\u00e0o"}'
    await call(app, "POST", "/v1/chat", content=body, headers=signed_headers(body))
    assert warmer._in_window()


async def test_switch_and_default(monkeypatch):
    live = {"mode": "live", "llm_model": "m", "database_url": "postgresql://x"}
    monkeypatch.setattr(factory, "make_encoder", lambda settings: MockEncoder())
    warmer = factory.make_chat_deps(Settings(**live)).warmer
    assert (warmer.interval, warmer.window) == (30, 1800)
    assert factory.make_chat_deps(Settings(**live, warm_interval_seconds=0)).warmer is None
    assert factory.make_chat_deps(Settings(mode="mock")).warmer is None
