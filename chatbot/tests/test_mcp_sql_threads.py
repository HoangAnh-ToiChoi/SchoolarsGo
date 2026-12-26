"""Số luồng đọc Postgres có trần kể cả khi lượt gọi đã bị bỏ dở."""

import threading
import time

import anyio
import pytest

from chatbot.mcp import server as server_module
from chatbot.mcp.limits import Gate, SqlThreads
from tests.test_mcp_server import make_server

pytestmark = pytest.mark.anyio


class SlowStore:
    """Câu SQL chỉ xong khi `free` được bật."""

    def __init__(self) -> None:
        self.free, self._lock = threading.Event(), threading.Lock()
        self.running = self.peak = self.started = 0

    def open_rows(self, today, columns=()):
        with self._lock:
            self.started += 1
            self.running += 1
            self.peak = max(self.peak, self.running)
        self.free.wait(5)
        with self._lock:
            self.running -= 1
        return []


async def test_timed_out_calls_keep_their_sql_slot(monkeypatch):
    monkeypatch.setattr(server_module, "CALL_SECONDS", 0.05)
    store = SlowStore()
    server = make_server(store, Gate(running=4, waiting=20, seconds=5))
    results = []

    async def call() -> None:
        results.append(await server.call_tool("searchScholarships", {}))

    async with anyio.create_task_group() as group:
        for _ in range(16):
            group.start_soon(call)
    # Mọi lượt đều được trả lời trong khi 4 câu SQL đầu vẫn chưa xong
    assert all(result.is_error and "thử lại" in result.content[0].text for result in results)
    assert (store.running, store.started, store.peak) == (4, 4, 4)

    store.free.set()
    monkeypatch.setattr(server_module, "CALL_SECONDS", 5)
    assert not (await server.call_tool("searchScholarships", {})).is_error
    assert store.peak <= 4


async def test_slots_come_back_after_errors_and_cancels():
    threads = SqlThreads(running=2)

    def broken() -> None:
        raise RuntimeError

    for _ in range(5):
        with pytest.raises(RuntimeError):
            await threads.run(broken)
    # Hủy ở nhiều thời điểm: trước khi luồng chạy, đang chạy, sát lúc xong
    for step in range(60):
        with anyio.move_on_after(step * 0.0001):
            await threads.run(lambda: time.sleep(0.002))
    await anyio.sleep(0.05)
    assert threads._slots.value == 2
