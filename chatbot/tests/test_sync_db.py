import datetime as dt

from chatbot.cli.main import main
from chatbot.data.sync_db import COLUMNS, STATE_SQL, SYNC_KEY, UPSERT_SQL, row_params, sync_rows, watermark


class RecordingCursor:
    def __init__(self) -> None:
        self.calls: list[tuple] = []

    def executemany(self, query, params_seq):
        self.calls.append(("many", query, params_seq))

    def execute(self, query, params):
        self.calls.append(("one", query, params))


def test_params_follow_columns_and_convert_deadline(sample_rows):
    row = sample_rows[0].model_copy(update={"deadline": "2027-01-31T20:00:00Z"})
    params = dict(zip(COLUMNS, row_params(row), strict=True))
    # 20:00 UTC ngày 31/1 = 3:00 sáng 1/2 giờ VN
    assert params["deadline"] == dt.date(2027, 2, 1)
    assert params["id"] == row.id
    assert "admin_locked_at" not in params


def test_upsert_is_one_executemany_with_placeholders(sample_rows):
    cursor = RecordingCursor()
    assert sync_rows(cursor, sample_rows) == len(sample_rows)
    (kind, query, params), state = cursor.calls
    assert (kind, query, len(params)) == ("many", UPSERT_SQL, len(sample_rows))
    assert "ON CONFLICT (id) DO UPDATE" in query
    assert query.count("%s") == len(COLUMNS)
    assert state == ("one", STATE_SQL, (SYNC_KEY, watermark(sample_rows)))


def test_watermark_compares_instants(sample_rows):
    early = sample_rows[0].model_copy(update={"updated_at": "2026-12-02T10:00:00+07:00"})
    late = sample_rows[1].model_copy(update={"updated_at": "2026-12-02T04:00:00Z"})
    assert watermark([early, late]) == "2026-12-02T04:00:00Z"


def test_empty_input_writes_nothing():
    cursor = RecordingCursor()
    assert sync_rows(cursor, []) == 0
    assert cursor.calls == []


def test_sync_twice_on_real_postgres_does_not_duplicate(pg_connect, sample_rows):
    for _ in range(2):
        with pg_connect() as connection, connection.cursor() as cursor:
            sync_rows(cursor, sample_rows)
    with pg_connect() as connection:
        count = connection.execute("SELECT count(*) FROM scholarships").fetchone()[0]
        state = connection.execute("SELECT value FROM sync_state WHERE key = %s", (SYNC_KEY,)).fetchone()
    assert count == len(sample_rows)
    assert state[0] == watermark(sample_rows)


def test_cli_sync_db(pg_connect, monkeypatch, capsys):
    from chatbot import factory
    from tests.conftest import SAMPLE_JSONL

    monkeypatch.setattr(factory, "connect_postgres", lambda settings: pg_connect())
    main(["syncDb", "--input", str(SAMPLE_JSONL)])
    assert "Đã chép 20 học bổng" in capsys.readouterr().out
