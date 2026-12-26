"""Postgres dùng một lần cho test nghiệm thu. Không bao giờ nối Postgres của chatbot (cổng 5433).

Tên container, cổng và chuỗi kết nối ghi cứng ở đây, không đọc biến môi trường nào.
"""

import json
import shutil
import subprocess
import time
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime

import psycopg

from chatbot.data.open_filter import VN_TZ

IMAGE = "postgres:16.16-alpine"
CONTAINER = "sgmcp-acceptance-pg"
LABEL = "sgmcp.acceptance"
CLUSTER = "sgmcp_acceptance"
HOST, PORT = "127.0.0.1", 5434
ADMIN_DSN = f"postgresql://chatbot:acceptance-admin@{HOST}:{PORT}/chatbot"
READER_PASSWORD = "acceptance-reader"
READER_DSN = f"postgresql://mcp_reader:{READER_PASSWORD}@{HOST}:{PORT}/chatbot"
START_SECONDS = 40
# Múi giờ luôn khác ngày với Việt Nam: UTC-11 còn ở hôm qua tới 18 giờ VN, UTC+14 sang ngày mai từ 17 giờ VN.
# Dùng cho cả server MCP lẫn Postgres để lộ code tính "hôm nay" theo giờ máy
OTHER_DAY_TZ = "Pacific/Kiritimati" if datetime.now(VN_TZ).hour >= 17 else "Pacific/Pago_Pago"


class Unavailable(Exception):
    """Máy này không chạy được container tạm: test cần Postgres phải skip, không phải pass."""


def docker(*args: str, stdin: str | None = None, timeout: float = 30) -> subprocess.CompletedProcess:
    command = ["docker", *args]
    return subprocess.run(command, input=stdin, capture_output=True, text=True, timeout=timeout)


def _check_docker() -> None:
    if not shutil.which("docker"):
        raise Unavailable("không có lệnh docker")
    try:
        ready = docker("version", "--format", "{{.Server.Version}}", timeout=10)
    except subprocess.TimeoutExpired as error:
        raise Unavailable("Docker không trả lời trong 10 giây") from error
    if ready.returncode:
        raise Unavailable("Docker đang tắt")
    # Không dùng `docker image inspect`: đã gặp máy có image mà lệnh đó báo không có, làm test skip oan
    if not docker("images", "-q", IMAGE).stdout.strip():
        raise Unavailable(f"máy chưa có image {IMAGE} (test không tự tải)")


def _remove_leftover() -> None:
    """Lần chạy trước bị ngắt có thể để lại container. Chỉ xóa khi đúng nhãn của bộ test này."""
    found = docker("container", "inspect", CONTAINER)
    if found.returncode:
        return
    labels = json.loads(found.stdout)[0]["Config"]["Labels"] or {}
    if LABEL not in labels:
        raise RuntimeError(f"container {CONTAINER} không phải của test này, không dám xóa")
    docker("rm", "-f", CONTAINER)


def _start() -> None:
    settings = {
        "shared_buffers": "16MB",
        "max_connections": "30",
        "fsync": "off",
        "wal_level": "minimal",
        "max_wal_senders": "0",
        "min_wal_size": "2MB",
        "max_wal_size": "8MB",
        # Dấu nhận biết để guard() chắc chắn đang nói chuyện với đúng container này
        "cluster_name": CLUSTER,
        "timezone": OTHER_DAY_TZ,
    }
    options = [part for name, value in settings.items() for part in ("-c", f"{name}={value}")]
    started = docker(
        *("run", "--rm", "-d", "--pull=never", "--name", CONTAINER, "--label", f"{LABEL}=1"),
        *("-p", f"{HOST}:{PORT}:5432", "--memory", "128m", "--memory-swap", "128m"),
        *("--tmpfs", "/var/lib/postgresql/data:rw,size=96m"),
        *("-e", "POSTGRES_USER=chatbot", "-e", "POSTGRES_DB=chatbot"),
        *("-e", "POSTGRES_PASSWORD=acceptance-admin", "-e", "POSTGRES_INITDB_ARGS=--wal-segsize=1"),
        *(IMAGE, "postgres", *options),
    )
    if started.returncode:
        docker("rm", "-f", CONTAINER)
        raise RuntimeError(f"không bật được container tạm: {started.stderr.strip()}")


def guard(connection: psycopg.Connection) -> None:
    """Chốt cuối trước khi ghi: đúng cổng, đúng cụm Postgres của container tạm."""
    cluster = connection.execute("SELECT current_setting('cluster_name')").fetchone()[0]
    if connection.info.port != PORT or connection.info.host != HOST or cluster != CLUSTER:
        raise RuntimeError(f"không phải Postgres tạm: cổng {connection.info.port}, cụm {cluster!r}")


@contextmanager
def admin() -> Iterator[psycopg.Connection]:
    with psycopg.connect(ADMIN_DSN, autocommit=True, connect_timeout=5) as connection:
        guard(connection)
        yield connection


def _wait_ready() -> None:
    published = docker("port", CONTAINER, "5432/tcp").stdout.split()
    if published != [f"{HOST}:{PORT}"]:
        raise RuntimeError(f"container tạm mở sai cổng: {published}")
    deadline = time.monotonic() + START_SECONDS
    while True:
        try:
            with admin():
                return
        except psycopg.OperationalError:
            if time.monotonic() > deadline:
                raise
            time.sleep(0.2)


@contextmanager
def container() -> Iterator[None]:
    _check_docker()
    _remove_leftover()
    try:
        _start()
        _wait_ready()
        yield
    finally:
        docker("rm", "-f", CONTAINER)


def run_sql_file(text: str) -> None:
    """Chạy bằng psql như chủ dự án sẽ làm, dừng ở lỗi đầu tiên."""
    command = ("exec", "-i", CONTAINER, "psql", "-U", "chatbot", "-d", "chatbot", "-v", "ON_ERROR_STOP=1")
    done = docker(*command, stdin=text)
    assert done.returncode == 0, f"mcpReader.sql chạy lỗi: {done.stderr.strip()}"
