"""Lớp bọc quanh mọi lượt gọi: trần số lượt, trần thời gian, lời báo lỗi và log."""

import logging
import sys

import anyio
import psycopg
import pytest

from chatbot.config.settings import McpSettings
from chatbot.factory import connector
from chatbot.mcp import server as server_module
from chatbot.mcp.limits import Busy, Gate
from chatbot.mcp.log import PrivateFormatter
from chatbot.mcp.rank_client import RankClient
from chatbot.mcp.server import ScholarsGoServer
from chatbot.mcp.tools import add_tools

pytestmark = pytest.mark.anyio
MARK = "zqxprivate"


class BrokenStore:
    def __init__(self, error: Exception) -> None:
        self.error = error

    def open_rows(self, today, columns=()):
        raise self.error


def make_server(store=None, gate: Gate | None = None) -> ScholarsGoServer:
    server = ScholarsGoServer(gate or Gate())
    add_tools(server, store, RankClient("http://127.0.0.1:1", ""))
    return server


async def error_of(server: ScholarsGoServer, name: str, arguments: dict) -> str:
    result = await server.call_tool(name, arguments)
    assert result.is_error
    return result.content[0].text


async def test_gate_limits_running_and_waiting():
    gate, running, peak, refused = Gate(running=2, waiting=3, seconds=5), 0, 0, 0

    async def one() -> None:
        nonlocal running, peak, refused
        try:
            async with gate.turn():
                running += 1
                peak = max(peak, running)
                await anyio.sleep(0.02)
                running -= 1
        except Busy:
            refused += 1

    async with anyio.create_task_group() as group:
        for _ in range(8):
            group.start_soon(one)
    assert (peak, refused) == (2, 3)
    # Xong việc thì lượt mới lại vào được
    async with gate.turn():
        pass


async def test_gate_gives_up_after_waiting_too_long():
    gate = Gate(running=1, waiting=1, seconds=0.02)
    async with gate.turn():
        with pytest.raises(Busy):
            async with gate.turn():
                pass


async def test_busy_and_timeout_ask_to_try_again(monkeypatch):
    gate = Gate(running=1, waiting=0)
    server = make_server(gate=gate)
    async with gate.turn():
        assert "thử lại" in await error_of(server, "searchScholarships", {})

    @server.tool()
    async def slow() -> str:
        await anyio.sleep(5)
        return ""

    monkeypatch.setattr(server_module, "CALL_SECONDS", 0.02)
    assert "thử lại" in await error_of(server, "slow", {})


@pytest.mark.parametrize(
    ("name", "arguments", "expected"),
    [
        (f"{MARK}Tool", {}, "Không có công cụ này"),
        ("searchScholarships", {f"{MARK}Key": 1}, "tham số lạ"),
        ("searchScholarships", {"degree": MARK}, "degree"),
        ("searchScholarships", {"country": MARK * 30}, "country"),
        ("searchScholarships", {"deadlineFrom": MARK}, "YYYY-MM-DD"),
        ("searchScholarships", {"deadlineFrom": "2027-02-01", "deadlineTo": "2027-01-01"}, "deadlineFrom"),
        ("searchScholarships", {"gpa": 5}, "gpaScale"),
        ("getScholarship", {"id": "a", "profile": {f"{MARK}Key": 1}}, "profile"),
        ("getScholarship", {"id": "a", "profile": {"certificates": [{"type": "a", "score": MARK}]}}, "score"),
        ("getScholarship", {"id": "a", "profile": {"certificates": [{"type": "a", "score": 1}] * 6}}, "5"),
    ],
)
async def test_bad_input_is_explained_without_echo(caplog, name, arguments, expected):
    caplog.set_level(logging.DEBUG)
    message = await error_of(make_server(), name, arguments)
    assert expected in message
    assert MARK not in message and MARK not in caplog.text


@pytest.mark.parametrize("error", [psycopg.OperationalError(MARK), RuntimeError(MARK)])
async def test_failure_hides_its_own_words(caplog, error):
    caplog.set_level(logging.DEBUG)
    message = await error_of(make_server(BrokenStore(error)), "searchScholarships", {})
    assert MARK not in message
    assert MARK not in caplog.text and type(error).__name__ in caplog.text


async def test_logger_of_others_shows_no_content():
    try:
        raise ValueError(MARK)
    except ValueError:
        record = logging.LogRecord("mcp.server", logging.ERROR, "", 1, "lỗi %s", (MARK,), sys.exc_info())
    line = PrivateFormatter().format(record)
    assert MARK not in line and "ValueError" in line and "mcp.server" in line


async def test_connection_keeps_both_limits_and_schema():
    settings = McpSettings(database_url="postgresql://x", data_version="v2")
    connect = connector(settings, options="-c statement_timeout=3000")
    assert connect.keywords["options"] == "-c statement_timeout=3000 -c search_path=v2,public"
    assert connector(settings).keywords["options"] == "-c search_path=v2,public"
