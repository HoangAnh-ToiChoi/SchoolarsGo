"""/health báo ok=false khi kho tra cứu không dùng được, không treo và không kiểm dồn."""

import asyncio
import threading

import httpx
import pytest
from psycopg.errors import UndefinedColumn
from qdrant_client.models import Distance, PointStruct, VectorParams

from chatbot.retrieval.readiness import CACHE_SECONDS, ReadyCheck
from tests.conftest import make_app

COLLECTION = "test"


class FakeConnection:
    def __init__(self, has_rows: bool) -> None:
        self._has_rows = has_rows

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return None

    def execute(self, _query):
        return self

    def fetchone(self):
        return (self._has_rows,)


@pytest.fixture
def indexed(client):
    client.create_collection(COLLECTION, vectors_config=VectorParams(size=2, distance=Distance.COSINE))
    client.upsert(COLLECTION, [PointStruct(id=1, vector=[0.1, 0.2])])
    return client


def broken_connect():
    raise OSError("Postgres tắt")


class OldSchemaConnection(FakeConnection):
    """Postgres chưa chạy migration mới nhất: bảng số đo thiếu cột."""

    def execute(self, query):
        if "turn_metrics" in query:
            raise UndefinedColumn("wrong_days")
        return self


async def health(check: ReadyCheck) -> dict:
    transport = httpx.ASGITransport(app=make_app(is_ready=check))
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
        response = await http.get("/health")
    assert response.status_code == 200
    return response.json()


@pytest.mark.anyio
async def test_ready_when_both_stores_have_data(indexed):
    assert (await health(ReadyCheck(lambda: FakeConnection(True), indexed, COLLECTION)))["ok"] is True


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("connect", "collection"),
    [
        (broken_connect, COLLECTION),
        (lambda: FakeConnection(False), COLLECTION),
        (lambda: FakeConnection(True), "chuaDung"),
        (lambda: OldSchemaConnection(True), COLLECTION),
    ],
    ids=["Postgres tắt", "bảng trống", "chưa có collection", "chưa chạy migration"],
)
async def test_not_ready_when_a_store_is_down_or_empty(indexed, connect, collection):
    assert (await health(ReadyCheck(connect, indexed, collection)))["ok"] is False


@pytest.mark.anyio
async def test_hanging_store_does_not_hang_health(indexed):
    release = threading.Event()

    def hanging_connect():
        release.wait(5)
        return FakeConnection(True)

    check = ReadyCheck(hanging_connect, indexed, COLLECTION, timeout=0.05)
    assert await asyncio.wait_for(check(), timeout=1) is False
    release.set()


@pytest.mark.anyio
async def test_checks_once_per_window_even_when_called_together(indexed):
    now, calls = [100.0], []

    def connect():
        calls.append(now[0])
        return FakeConnection(True)

    check = ReadyCheck(connect, indexed, COLLECTION, clock=lambda: now[0])
    assert await asyncio.gather(check(), check(), check()) == [True, True, True]
    now[0] += CACHE_SECONDS - 1
    await check()
    assert len(calls) == 1
    now[0] += 1
    await check()
    assert len(calls) == 2


@pytest.mark.anyio
async def test_reads_the_real_scholarships_table(pg_connect, indexed):
    assert await ReadyCheck(pg_connect, indexed, COLLECTION)() is False
