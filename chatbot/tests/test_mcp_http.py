"""Lớp HTTP: chạy uvicorn thật trên một cổng tạm, gửi request thô mà client chuẩn không bao giờ gửi."""

import json
import logging
import socket
import time
from contextlib import asynccontextmanager

import anyio
import httpx
import pytest

from chatbot.mcp.http_server import MAX_BODY, RequestGuard, build_app, build_uvicorn, serve
from chatbot.mcp.log import PrivateFormatter
from chatbot.mcp.quota import Quota
from tests.test_mcp_server import MARK, BrokenStore, make_server
from tests.test_mcp_tools import FakeStore, row

pytestmark = pytest.mark.anyio
HEADERS = {"accept": "application/json, text/event-stream", "content-type": "application/json"}
MODERN = "2026-07-28"


@asynccontextmanager
async def running(app):
    with socket.create_server(("127.0.0.1", 0)) as listener:
        server = build_uvicorn(app)
        async with anyio.create_task_group() as group:
            group.start_soon(server.serve, [listener])
            while not server.started:
                await anyio.sleep(0.005)
            url = f"http://127.0.0.1:{listener.getsockname()[1]}"
            async with httpx.AsyncClient(base_url=url, headers=HEADERS, timeout=10) as client:
                yield client
            server.should_exit = True


def tool_server(store=None, **quota):
    server = make_server(store or FakeStore(row("a", title="Award")))
    server._quota = Quota(**quota)
    return server


def message(method: str = "tools/call", params: dict | None = None, number: int = 1) -> dict:
    params = {"name": "searchScholarships", "arguments": {}} if params is None else params
    return {"jsonrpc": "2.0", "id": number, "method": method, "params": params}


async def is_refused(client, headers=()) -> bool:
    response = await client.post("/mcp", json=message(), headers=headers)
    return response.json()["result"]["isError"]


async def test_batch_is_refused_as_a_whole():
    server = tool_server(per_ip=1)
    async with running(build_app(server)) as client:
        for headers in ({}, {"mcp-protocol-version": "2025-03-26"}, {"mcp-protocol-version": MODERN}):
            batch = [message(number=number) for number in range(50)]
            response = await client.post("/mcp", json=batch, headers=headers)
            assert response.status_code == 400
            assert "result" not in response.json()
        # Không lượt nào trong các batch trên đã chạy hay bị tính
        assert not server._quota._accepted
        assert not await is_refused(client)
        assert await is_refused(client)


async def test_bad_calls_count_but_other_methods_do_not():
    async with running(build_app(tool_server(per_ip=2))) as client:
        for _ in range(5):
            assert (await client.post("/mcp", json=message("tools/list", {}))).status_code == 200
        for name, arguments in (("nothing", {}), ("searchScholarships", {"limit": 99})):
            body = message(params={"name": name, "arguments": arguments})
            assert (await client.post("/mcp", json=body)).json()["result"]["isError"]
        assert await is_refused(client)


async def test_missing_broken_and_repeated_ip_share_one_limit():
    async with running(build_app(tool_server(per_ip=3))) as client:
        name = "CF-Connecting-IP"
        odd = [[], [(name, "abc")], [(name, "160.79.104.10"), (name, "160.79.104.11")]]
        assert [await is_refused(client, headers) for headers in odd] == [False] * 3
        assert [await is_refused(client, headers) for headers in odd] == [True] * 3
        # X-Forwarded-For do người gọi tự đặt, không được tin
        assert await is_refused(client, [("X-Forwarded-For", "203.0.113.9")])
        assert not await is_refused(client, [(name, "203.0.113.9")])


async def raw(client, data: bytes) -> tuple[anyio.abc.SocketStream, float]:
    stream = await anyio.connect_tcp("127.0.0.1", client.base_url.port)
    await stream.send(data)
    return stream, time.monotonic()


async def test_slow_body_is_dropped_and_frees_its_place():
    app = RequestGuard(build_app(tool_server())._app, requests=1, body_seconds=0.3)
    head = b"POST /mcp HTTP/1.1\r\nhost: 127.0.0.1\r\ncontent-length: 5000\r\n\r\n"
    async with running(app) as client:
        stream, started = await raw(client, head)
        answer = b""
        async with stream, anyio.create_task_group() as group:

            async def drip() -> None:
                while True:
                    await stream.send(b" ")
                    await anyio.sleep(0.02)

            group.start_soon(drip)
            await anyio.sleep(0.1)
            assert (await client.post("/mcp", json=message())).status_code == 503
            answer = await stream.receive()
            group.cancel_scope.cancel()
        assert answer.startswith(b"HTTP/1.1 408") and b"connection: close" in answer
        assert time.monotonic() - started < 2
        assert (await client.post("/mcp", json=message())).status_code == 200


async def test_stuck_request_is_cut():
    async def stuck(scope, receive, send):
        await receive()
        await anyio.sleep(60)

    guard = RequestGuard(stuck, requests=1, seconds=0.1)
    async with httpx.AsyncClient(transport=httpx.ASGITransport(guard), base_url="http://127.0.0.1") as client:
        for _ in range(3):
            response = await client.post("/mcp", json={})
            assert response.status_code == 503 and "thử lại" in response.text


async def test_body_limit_is_exact():
    async with running(build_app(tool_server())) as client:
        body = json.dumps(message("tools/list", {})).encode()
        assert (await client.post("/mcp", content=body.ljust(MAX_BODY))).status_code == 200
        assert (await client.post("/mcp", content=body.ljust(MAX_BODY + 1))).status_code == 413


async def test_no_redirect_no_stream():
    prefix = "io.modelcontextprotocol"
    meta = {
        f"{prefix}/protocolVersion": MODERN,
        f"{prefix}/clientInfo": {"name": "t", "version": "1"},
        f"{prefix}/clientCapabilities": {},
    }
    async with running(build_app(tool_server())) as client:
        assert (await client.post("/mcp/", json=message())).status_code == 404
        assert (await client.get("/mcp")).status_code == 405
        listen = message("subscriptions/listen", {"notifications": {"toolsListChanged": True}, "_meta": meta})
        for headers in ({}, {"mcp-protocol-version": MODERN, "mcp-method": "subscriptions/listen"}):
            response = await client.post("/mcp", json=listen, headers=headers)
            assert "event-stream" not in response.headers["content-type"]
            assert response.json()["error"]["message"] == "Method not found"


@pytest.fixture
def printed(capsys):
    """Log như khi chạy thật, nhưng mở hết mức để thấy cả dòng mà bình thường không in."""
    root, lines = logging.getLogger(), []

    class Keep(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            lines.append(PrivateFormatter().format(record))

    handler, level = Keep(), root.level
    root.addHandler(handler)
    root.setLevel(logging.DEBUG)
    yield lines
    root.removeHandler(handler)
    root.setLevel(level)


async def test_log_and_errors_hide_ip_query_and_content(printed):
    broken = make_server(BrokenStore(RuntimeError(f"/Users/{MARK} SELECT")))
    broken._quota = Quota()
    ip = "203.0.113.77"
    answers = []
    async with running(build_app(broken)) as client:
        headers = {"CF-Connecting-IP": ip, "X-Forwarded-For": ip}
        call = {"name": "searchScholarships", "arguments": {"country": MARK}}
        bodies = [
            json.dumps(message(params=call)),
            json.dumps(message(params={"name": MARK, "arguments": {MARK: MARK}})),
            json.dumps(message(params={"name": [MARK], "arguments": MARK})),
            json.dumps(message(f"{MARK}/x", {MARK: MARK})),
            json.dumps([message(params=call)]),
            f'{{"{MARK}',
            f'"{MARK}"',
        ]
        for version in ({}, {"mcp-protocol-version": MODERN}):
            for body in bodies:
                answers.append(
                    await client.post(f"/mcp?q={MARK}", content=body, headers={**headers, **version})
                )
        for changes in ({"host": MARK}, {"origin": f"https://{MARK}"}, {"mcp-protocol-version": MARK}):
            answers.append(await client.post("/mcp", content=bodies[0], headers={**headers, **changes}))
        answers.append(await client.get(f"/{MARK}?q={MARK}", headers=headers))

    async def crash(scope, receive, send):
        if scope["type"] == "http":
            raise RuntimeError(f"{MARK} {ip}")
        await build_app(broken)(scope, receive, send)

    async with running(RequestGuard(crash)) as client:
        answers.append(await client.post("/mcp", content=bodies[0], headers=headers))
    assert answers[-1].status_code == 500

    log = "\n".join(printed)
    assert "tool=searchScholarships code=internalError" in log
    assert MARK not in log and ip not in log
    for response in answers:
        assert response.status_code < 600 and len(response.text) <= 500
        for secret in ("Traceback", "/Users/", "SELECT", "RuntimeError", ip, "pydantic", ".py"):
            assert secret not in response.text, (secret, response.text)


def test_busy_port_is_explained():
    with socket.create_server(("127.0.0.1", 0)) as taken:
        with pytest.raises(SystemExit, match="Không mở được cổng"):
            serve(make_server(), taken.getsockname()[1])
    with pytest.raises(SystemExit, match="Không mở được cổng"):
        serve(make_server(), 70_000)
