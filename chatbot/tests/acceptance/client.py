"""Gọi server MCP thật bằng SDK `mcp` 2.x. Chỉ dùng lệnh, biến môi trường và tên trường ghi trong spec.

Import `mcp` nằm trong hàm: chưa cài gói thì test đỏ lúc chạy, không vỡ lúc collect.
"""

import json
import os
import re
import socket
import subprocess
import sys
import time
from collections.abc import Awaitable, Callable, Iterator
from contextlib import asynccontextmanager, contextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import anyio

from tests.acceptance.postgres import OTHER_DAY_TZ

CHATBOT = Path(__file__).resolve().parents[2]
COMMAND = ["-m", "chatbot.cli", "mcp"]
START_SECONDS = 20
CALL_SECONDS = 15
SESSION_SECONDS = 60
Call = tuple[str, dict[str, Any]]

# Dấu vết nội bộ không được lộ cho người gọi
INTERNALS = re.compile(
    r"Traceback|psycopg|SELECT |statement timeout|mcp_reader|acceptance-|postgresql://|/Users/|/home/"
    r"|site-packages|\.py\b|127\.0\.0\.1",
)


@dataclass
class Outcome:
    is_error: bool
    data: dict
    text: str
    size: int
    seconds: float

    def ids(self) -> list[str]:
        return [item["id"] for item in self.data["items"]]

    def exact_ids(self) -> list[str]:
        return [item["id"] for item in self.data["items"] if item["countryMatch"] == "exact"]


def base_env(database_url: str | None = None, rank_url: str | None = None, rank_key: str = "") -> dict:
    """Môi trường dựng từ đầu: DATABASE_URL, khóa Groq... của máy không lọt vào server đang thử."""
    env = {name: os.environ[name] for name in ("PATH", "HOME", "LANG") if name in os.environ}
    env |= {"PYTHONPATH": str(CHATBOT), "DATA_VERSION": "v2", "TZ": OTHER_DAY_TZ}
    if database_url is not None:
        env["MCP_DATABASE_URL"] = database_url
    if rank_url:
        env |= {"RANK_URL": rank_url, "RANK_KEY": rank_key}
    return env


def _parse(result) -> tuple[dict, str]:
    text = "\n".join(getattr(block, "text", "") for block in result.content)
    data = result.structured_content
    if data is None:
        try:
            data = json.loads(text)
        except ValueError:
            data = {}
    return data if isinstance(data, dict) else {}, text


async def call(client, name: str, arguments: dict) -> Outcome:
    from mcp import MCPError

    started = time.monotonic()
    try:
        result = await client.call_tool(name, arguments, read_timeout_seconds=CALL_SECONDS)
    except MCPError as error:
        # Lỗi mức giao thức và isError đều là "trả lỗi" với người gọi
        return Outcome(True, {}, str(error), len(str(error)), time.monotonic() - started)
    data, text = _parse(result)
    # SDK gửi dữ liệu hai lần: trần kích thước tính tổng cả hai
    structured = result.structured_content
    size = len(text) + (0 if structured is None else len(json.dumps(structured, ensure_ascii=False)))
    return Outcome(result.is_error, data, text, size, time.monotonic() - started)


async def call_together(client, calls: list[Call]) -> list[Outcome]:
    """Gọi tất cả cùng một lúc, trên cùng một client."""
    outcomes: list[Outcome | None] = [None] * len(calls)

    async def one(index: int, name: str, arguments: dict) -> None:
        outcomes[index] = await call(client, name, arguments)

    await client.list_tools()
    async with anyio.create_task_group() as group:
        for index, (name, arguments) in enumerate(calls):
            group.start_soon(one, index, name, arguments)
    return outcomes


@dataclass
class StdioServer:
    """Mỗi lần `run` bật một tiến trình server mới qua stdio rồi tắt."""

    env: dict
    folder: Path
    logs: list[str] = field(default_factory=list)

    @property
    def log(self) -> str:
        return "\n".join(self.logs)

    def session(self, work: Callable[[Any], Awaitable[Any]]) -> Any:
        from mcp import Client, StdioServerParameters, stdio_client

        params = StdioServerParameters(command=sys.executable, args=COMMAND, env=self.env, cwd=self.folder)
        path = self.folder / f"stderr{len(self.logs)}.log"

        async def main() -> Any:
            with path.open("w", encoding="utf-8") as errors, anyio.fail_after(SESSION_SECONDS):
                async with Client(stdio_client(params, errlog=errors)) as client:
                    return await work(client)

        try:
            return anyio.run(main)
        except Exception as error:
            tail = path.read_text(encoding="utf-8")[-600:] if path.exists() else ""
            raise AssertionError(f"server MCP stdio không chạy được: {error!r}\n{tail}") from error
        finally:
            self.logs.append(path.read_text(encoding="utf-8") if path.exists() else "")

    def run(self, *calls: Call) -> list[Outcome]:
        async def work(client) -> list[Outcome]:
            return [await call(client, name, arguments) for name, arguments in calls]

        return self.session(work)

    def one(self, tool: str, /, **arguments) -> Outcome:
        return self.run((tool, arguments))[0]


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


@dataclass
class HttpServer:
    port: int
    process: subprocess.Popen
    log_path: Path

    @property
    def origin(self) -> str:
        return f"http://127.0.0.1:{self.port}"

    @property
    def url(self) -> str:
        return f"{self.origin}/mcp"

    @property
    def log(self) -> str:
        return self.log_path.read_text(encoding="utf-8")

    @asynccontextmanager
    async def client(self, ip: str | None = None):
        import httpx2
        from mcp import Client
        from mcp.client.streamable_http import streamable_http_client

        # Cloudflare gắn IP người gọi vào header này
        headers = {"CF-Connecting-IP": ip} if ip else {}
        limits = httpx2.Limits(max_connections=None)
        async with httpx2.AsyncClient(headers=headers, timeout=CALL_SECONDS, limits=limits) as http:
            async with Client(streamable_http_client(self.url, http_client=http)) as client:
                yield client

    def session(self, work: Callable[[Any], Awaitable[Any]], ip: str | None = None) -> Any:
        async def main() -> Any:
            with anyio.fail_after(SESSION_SECONDS):
                async with self.client(ip) as client:
                    return await work(client)

        return anyio.run(main)

    def run(self, *calls: Call, ip: str | None = None) -> list[Outcome]:
        async def work(client) -> list[Outcome]:
            return [await call(client, name, arguments) for name, arguments in calls]

        return self.session(work, ip)

    def together(self, calls: list[Call], ip: str) -> list[Outcome]:
        return self.session(lambda client: call_together(client, calls), ip)


def _listening(port: int) -> bool:
    with socket.socket() as probe:
        probe.settimeout(0.3)
        return probe.connect_ex(("127.0.0.1", port)) == 0


@contextmanager
def http_server(env: dict, folder: Path) -> Iterator[HttpServer]:
    port, log_path = free_port(), folder / "http.log"
    command = [sys.executable, *COMMAND, "--http", "--port", str(port)]
    with log_path.open("w", encoding="utf-8") as log:
        process = subprocess.Popen(
            command, env=env, cwd=folder, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT
        )
    server = HttpServer(port, process, log_path)
    try:
        end = time.monotonic() + START_SECONDS
        while not _listening(port):
            assert process.poll() is None, f"server MCP HTTP dừng lúc khởi động:\n{server.log[-600:]}"
            assert time.monotonic() < end, f"server MCP HTTP không mở cổng sau {START_SECONDS} giây"
            time.sleep(0.05)
        yield server
    finally:
        process.terminate()
        try:
            process.wait(5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def run_command(env: dict, folder: Path, *extra: str, seconds: float = 15) -> subprocess.CompletedProcess:
    """Chạy server tới khi tự dừng; stdin đóng sẵn. Không dừng thì TimeoutExpired làm test đỏ."""
    command = [sys.executable, *COMMAND, *extra]
    return subprocess.run(
        command,
        env=env,
        cwd=folder,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        timeout=seconds,
    )


def cards(value: Any) -> Iterator[dict]:
    """Mọi thẻ học bổng ở bất kỳ tầng nào của kết quả."""
    if isinstance(value, dict):
        if "id" in value and "title" in value:
            yield value
        for inner in value.values():
            yield from cards(inner)
    elif isinstance(value, list):
        for inner in value:
            yield from cards(inner)


def assert_clean_error(outcome: Outcome) -> None:
    assert outcome.is_error, f"phải trả lỗi, đã trả {outcome.text[:200]}"
    assert outcome.text.strip(), "lỗi không có thông báo"
    assert len(outcome.text) <= 500, f"thông báo lỗi dài {len(outcome.text)} ký tự"
    leaked = INTERNALS.search(outcome.text)
    assert not leaked, f"lỗi lộ chi tiết nội bộ: {leaked[0]!r}"
