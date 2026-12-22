"""syncDb --source api với Express giả (httpx.MockTransport), Postgres giả và Qdrant ":memory:"."""

import contextlib
import json
import logging
from datetime import datetime

import httpx
import pytest

from chatbot.cli.main import main
from chatbot.data.changes_client import ChangesClient, SyncError, check_base_url
from chatbot.data.scope_filter import is_scholarship
from chatbot.data.sync_api import CURSOR_KEY, IndexPaths, PostgresStore, pull_changes, refresh_index
from chatbot.data.sync_db import SYNC_KEY
from chatbot.data.vectors import read_vectors
from chatbot.retrieval.encoder import MockEncoder
from chatbot.retrieval.qdrant_store import COLLECTION
from tests.conftest import SAMPLE_JSONL, fixture_id

INTERNAL_KEY = "k" * 40
CHANGED = fixture_id("13")
DELETED = fixture_id("14")


def _instant(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


class FakeExpress:
    """Làm đúng như CHANGES_SQL: sắp theo (updated_at, id), con trỏ (since, afterId), next khi trang đầy."""

    def __init__(self) -> None:
        lines = SAMPLE_JSONL.read_text(encoding="utf-8").splitlines()
        self.rows = {row["id"]: row for row in map(json.loads, lines)}
        self.calls: list[httpx.Request] = []
        self.fail_calls: set[int] = set()

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.calls.append(request)
        if len(self.calls) in self.fail_calls:
            raise httpx.ConnectError("mất mạng", request=request)
        if request.headers.get("x-internal-key") != INTERNAL_KEY:
            body = {
                "success": False,
                "code": "INTERNAL_KEY_INVALID",
                "message": "Thiếu hoặc sai khóa nội bộ.",
            }
            return httpx.Response(401, json=body)
        since, after = request.url.params.get("since"), request.url.params.get("afterId")
        limit = int(request.url.params["limit"])
        ordered = sorted(self.rows.values(), key=lambda row: (_instant(row["updated_at"]), row["id"]))
        rows = [
            row
            for row in ordered
            if since is None
            or _instant(row["updated_at"]) > _instant(since)
            or (_instant(row["updated_at"]) == _instant(since) and after and row["id"] > after)
        ][:limit]
        next_cursor = (
            {"since": rows[-1]["updated_at"], "afterId": rows[-1]["id"]} if len(rows) == limit else None
        )
        return httpx.Response(200, json={"success": True, "data": {"items": rows, "next": next_cursor}})

    def touch(self, scholarship_id: str, **changes) -> None:
        self.rows[scholarship_id] = {
            **self.rows[scholarship_id],
            **changes,
            "updated_at": "2026-12-22T05:00:00Z",
        }


class FakeStore:
    def __init__(self) -> None:
        self.state: dict[str, str] = {}
        self.rows: dict[str, object] = {}
        self.deleted: list[str] = []

    def load_state(self, key):
        return self.state.get(key)

    def save_page(self, rows, cursor):
        self.rows.update((row.id, row) for row in rows if is_scholarship(row))
        if cursor:
            self.state[CURSOR_KEY] = cursor.model_dump_json()

    def delete(self, ids):
        self.deleted.extend(ids)
        for scholarship_id in ids:
            self.rows.pop(scholarship_id, None)


@pytest.fixture
def server():
    return FakeExpress()


@pytest.fixture
def make_client(server):
    def make(key: str = INTERNAL_KEY, handler=None, sleeps: list | None = None) -> ChangesClient:
        transport = httpx.MockTransport(handler or server.handler)
        sleep = sleeps.append if sleeps is not None else lambda seconds: None
        return ChangesClient("https://express.test", key, transport=transport, sleep=sleep, limit=3)

    return make


@pytest.fixture
def paths(tmp_path):
    return IndexPaths(
        chunks=tmp_path / "chunks.parquet",
        report=tmp_path / "report.json",
        vectors=tmp_path / "vectors.parquet",
        handbook=None,
    )


def _ids_in_qdrant(client) -> set[str]:
    points, _ = client.scroll(COLLECTION, limit=1000, with_payload=True)
    return {point.payload["scholarshipId"] for point in points}


def test_base_url_requires_https_except_localhost():
    assert check_base_url("https://express.test/") == "https://express.test"
    assert check_base_url("http://127.0.0.1:8000") == "http://127.0.0.1:8000"
    for bad in (
        "http://express.test",
        "https://user:pass@express.test",
        "https://express.test?a=1",
        "ftp://x",
    ):
        with pytest.raises(SyncError):
            check_base_url(bad)


def test_pulls_every_page_and_saves_cursor(server, make_client, tmp_path):
    store, mirror = FakeStore(), tmp_path / "mirror.jsonl"
    pulled = pull_changes(make_client(), store, mirror)
    assert (pulled.pages, pulled.changed, pulled.skipped) == (7, 20, 0)
    assert len(mirror.read_text(encoding="utf-8").splitlines()) == 20
    assert len(store.rows) == sum(is_scholarship(row) for row in pulled.rows)
    assert json.loads(store.state[CURSOR_KEY])["since"] == "2026-12-21T03:00:00Z"
    assert all(call.headers["x-internal-key"] == INTERNAL_KEY for call in server.calls)


def test_rerun_without_changes_changes_nothing(make_client, tmp_path, paths, client):
    store, mirror = FakeStore(), tmp_path / "mirror.jsonl"
    first = refresh_index(pull_changes(make_client(), store, mirror), client, paths, MockEncoder())
    assert first.encoded == len(first.chunks) > 0
    before = mirror.read_text(encoding="utf-8")
    again = pull_changes(make_client(), store, mirror)
    assert (again.pages, again.changed) == (1, 0)
    second = refresh_index(again, client, paths, MockEncoder())
    assert second.encoded == 0
    assert mirror.read_text(encoding="utf-8") == before


def test_changed_scholarship_reencodes_only_its_changed_chunks(server, make_client, tmp_path, paths, client):
    store, mirror = FakeStore(), tmp_path / "mirror.jsonl"
    refresh_index(pull_changes(make_client(), store, mirror), client, paths, MockEncoder())
    old = read_vectors(paths.vectors)
    server.touch(CHANGED, eligibility="Điều kiện mới: tốt nghiệp đại học, có hai năm kinh nghiệm làm việc.")
    pulled = pull_changes(make_client(), store, mirror)
    assert pulled.changed == 1
    result = refresh_index(pulled, client, paths)
    assert result.pending and all(
        chunk_id.startswith(f"scholarship:{CHANGED}#") for chunk_id in result.pending
    )
    result = refresh_index(pulled, client, paths, MockEncoder())
    new = read_vectors(paths.vectors)
    changed = {key for key in new if old.get(key, {}).get("textHash") != new[key]["textHash"]}
    assert result.encoded == len(changed) >= 1
    assert all(key.startswith(f"scholarship:{CHANGED}#") for key in changed)


def test_closed_and_deleted_scholarships_are_removed(server, make_client, tmp_path, paths, client):
    store, mirror = FakeStore(), tmp_path / "mirror.jsonl"
    refresh_index(pull_changes(make_client(), store, mirror), client, paths, MockEncoder())
    assert {CHANGED, DELETED} <= _ids_in_qdrant(client)
    server.touch(CHANGED, is_active=False)
    del server.rows[DELETED]
    pulled = pull_changes(make_client(), store, mirror, full=True)
    assert pulled.absent == (DELETED,)
    assert store.deleted == [DELETED] and DELETED not in store.rows
    assert store.rows[CHANGED].is_active is False
    result = refresh_index(pulled, client, paths)
    assert {CHANGED, DELETED} <= set(result.removed)
    assert not {CHANGED, DELETED} & _ids_in_qdrant(client)
    assert DELETED not in mirror.read_text(encoding="utf-8")


def test_wrong_key_fails_clearly_without_moving_cursor(make_client, tmp_path):
    store = FakeStore()
    with pytest.raises(SyncError, match="401") as error:
        pull_changes(make_client(key="WRONGKEY" * 5), store, tmp_path / "mirror.jsonl")
    assert "WRONGKEY" not in str(error.value)
    assert store.state == {} and store.rows == {}


def test_broken_items_are_skipped_with_log(server, make_client, tmp_path, caplog):
    server.rows[fixture_id("02")]["title"] = "x" * 600
    server.rows[fixture_id("03")]["min_gpa"] = "không phải số"
    store = FakeStore()
    with caplog.at_level(logging.WARNING, logger="scholarsgo.chatbot"):
        pulled = pull_changes(make_client(), store, tmp_path / "mirror.jsonl")
    assert (pulled.changed, pulled.skipped) == (18, 2)
    assert fixture_id("02") not in store.rows
    assert "Bỏ qua học bổng hỏng" in caplog.text and "xxxx" not in caplog.text


def test_network_failure_keeps_cursor_at_last_good_page(server, make_client, tmp_path):
    store, mirror = FakeStore(), tmp_path / "mirror.jsonl"
    sleeps: list[float] = []
    server.fail_calls = {3, 4, 5}
    with pytest.raises(SyncError, match="Không gọi được Express"):
        pull_changes(make_client(sleeps=sleeps), store, mirror)
    assert json.loads(store.state[CURSOR_KEY]) == {
        "since": "2026-12-07T03:00:00Z",
        "afterId": fixture_id("06"),
    }
    assert len(store.rows) == 6 and sleeps == [1.0, 2.0]
    server.fail_calls = set()
    pulled = pull_changes(make_client(), store, mirror)
    assert pulled.changed == 14
    assert len(mirror.read_text(encoding="utf-8").splitlines()) == 20


def test_transient_server_error_is_retried(server, make_client, tmp_path):
    answers = iter([httpx.Response(503, headers={"retry-after": "120"})])

    def flaky(request):
        return next(answers, None) or server.handler(request)

    sleeps: list[float] = []
    pulled = pull_changes(make_client(handler=flaky, sleeps=sleeps), FakeStore(), tmp_path / "mirror.jsonl")
    assert pulled.changed == 20 and sleeps == [30.0]


def test_redirect_and_oversized_answers_are_refused(make_client, tmp_path):
    def redirect(request):
        assert request.url.host == "express.test"
        return httpx.Response(302, headers={"location": "https://other.example/steal"})

    with pytest.raises(SyncError, match="chuyển hướng"):
        pull_changes(make_client(handler=redirect), FakeStore(), tmp_path / "a.jsonl")

    def huge(request):
        return httpx.Response(200, content=b"[" + b" " * 8_000_001 + b"]")

    with pytest.raises(SyncError, match="quá lớn"):
        pull_changes(make_client(handler=huge), FakeStore(), tmp_path / "b.jsonl")


def test_malformed_envelope_stops_without_cursor(make_client, tmp_path):
    store = FakeStore()
    with pytest.raises(SyncError, match="hợp đồng"):
        pull_changes(
            make_client(handler=lambda request: httpx.Response(200, json={"items": []})),
            store,
            tmp_path / "m",
        )
    assert store.state == {}


def test_resumes_from_file_sync_watermark(server, make_client, tmp_path):
    mirror = tmp_path / "mirror.jsonl"
    mirror.write_text(SAMPLE_JSONL.read_text(encoding="utf-8"), encoding="utf-8")
    store = FakeStore()
    store.state[SYNC_KEY] = "2026-12-21T03:00:00Z"
    pulled = pull_changes(make_client(), store, mirror)
    assert (pulled.pages, pulled.changed) == (1, 0)
    assert server.calls[0].url.params["since"] == "2026-12-21T03:00:00Z"


def test_cli_api_requires_express_url(monkeypatch):
    monkeypatch.delenv("EXPRESS_URL", raising=False)
    with pytest.raises(RuntimeError, match="EXPRESS_URL"):
        main(["syncDb", "--source", "api"])


def test_postgres_store_pages_twice_without_duplicates(pg_connect, make_client, tmp_path):
    mirror = tmp_path / "mirror.jsonl"
    for _ in range(2):
        with pg_connect() as connection:
            pull_changes(make_client(), PostgresStore(connection), mirror)
    with pg_connect() as connection:
        count = connection.execute("SELECT count(*) FROM scholarships").fetchone()[0]
        cursor = connection.execute("SELECT value FROM sync_state WHERE key = %s", (CURSOR_KEY,)).fetchone()
    assert count == 20
    assert json.loads(cursor[0])["since"] == "2026-12-21T03:00:00Z"


class FakeConnection:
    """Ghi lại SQL theo từng giao dịch: kiểm PostgresStore mà không cần Postgres."""

    def __init__(self) -> None:
        self.autocommit = False
        self.committed: list[list[str]] = []
        self.current: list[str] | None = None

    @contextlib.contextmanager
    def transaction(self):
        self.current = []
        yield
        self.committed.append(self.current)
        self.current = None

    @contextlib.contextmanager
    def cursor(self):
        yield self

    def execute(self, query, params=None):
        self.current.append(query.split()[0])
        return self

    def executemany(self, query, params_seq):
        self.current.append(query.split()[0])

    def fetchone(self):
        return None


def test_postgres_store_commits_one_transaction_per_page(make_client, tmp_path):
    connection = FakeConnection()
    connection.current = []
    pulled = pull_changes(make_client(), PostgresStore(connection), tmp_path / "mirror.jsonl")
    assert connection.autocommit is True
    assert len(connection.committed) == pulled.pages
    # Mỗi trang: upsert + mốc updated_at + con trỏ, trong cùng một giao dịch
    assert connection.committed[0] == ["INSERT", "INSERT", "INSERT"]
