"""Dựng dữ liệu v2. Học bổng trong test là bịa."""

import json
import uuid
from datetime import date

import psycopg
import pytest

from chatbot import factory
from chatbot.cli.main import main
from chatbot.config.settings import Settings
from chatbot.data.load import load_index
from chatbot.data.prepare import prepare
from chatbot.data.sync_db import sync_rows
from chatbot.data.vectors import encode_chunks
from chatbot.db.versions import create_schema, replace_rows
from chatbot.enrich.v2rows import flatten, key_lines, last_deadline, restore_links, to_row, usable
from chatbot.retrieval.encoder import MockEncoder
from chatbot.retrieval.qdrant_store import hybrid_search
from chatbot.retrieval.sql_tools import run_tool
from chatbot.schemas.chat import Filters, Understanding

TODAY = date(2026, 12, 23)
OLD_ID, NEW_ID = str(uuid.UUID(int=1)), str(uuid.UUID(int=2))
OLD = {
    "id": OLD_ID, "slug": "alba", "title": "Alba 2026", "country": "Sweden", "degree": "Master",
    "summary": "Học bổng cũ.", "deadline": "2027-01-15", "source_url": "https://blog.example/a",
    "min_ielts": 6.0, "updated_at": "2026-12-01T00:00:00Z",
}  # fmt: skip
RECORD = {
    "scholarshipId": OLD_ID, "title": "Alba 2027", "country": "Sweden", "provider": None,
    "degrees": ["Bachelor", "Master"], "cycle": "2027", "eligibleForVietnam": True,
    "deadlines": [{"date": "2027-02-01", "appliesTo": ""}, {"date": "2027-03-01", "appliesTo": "Y khoa"}],
    "minGpa": [{"value": 7.0, "scale": 10, "appliesTo": ""}], "officialUrl": "https://uni.example/a",
    "amounts": [{"value": 10, "unit": "%", "appliesTo": ""}, {"value": 20, "unit": "%", "appliesTo": "giỏi"}],
    "reviewStatus": "autoApproved",
}  # fmt: skip
FRESH = {**RECORD, "scholarshipId": NEW_ID, "title": "Vela Award"}
TEXTS = {
    "benefits": {"value": ["Miễn học phí"], "quoteVerified": True},
    "eligibility": {"value": ["Tuổi dưới 30"], "quoteVerified": False},
}


def key_info(record: dict, old: dict | None, about: dict | None = None):
    chunks, _ = prepare([to_row(record, old, about or {}, TODAY)], None, TODAY)
    return next(chunk for chunk in chunks if chunk.chunkId.endswith("#keyInfo"))


def test_approved_values_win_and_lines_keep_every_value_with_its_scope():
    chunk = key_info(RECORD, OLD)
    assert "Hạn nộp: 01/02/2027; 01/03/2027 (Y khoa)" in chunk.text
    assert "Bậc học: Cử nhân (Bachelor), Thạc sĩ (Master)" in chunk.text
    assert "Giá trị: 10%; 20% (giỏi)" in chunk.text and "Người Việt nộp được: Có" in chunk.text
    assert "15/01/2027" not in chunk.text and "Kiểm dữ liệu: máy" in chunk.text
    assert chunk.deadline == "2027-02-01" and chunk.degree == "Bachelor, Master"
    assert chunk.url == "/scholarships/alba"


def test_unapproved_record_keeps_old_data_but_a_denied_value_is_removed():
    blank = {"scholarshipId": OLD_ID, "title": "Alba 2026", "country": "Sweden"}
    row = to_row(blank, OLD, {}, TODAY)
    assert (row.deadline, row.degree, row.summary) == ("2027-01-15", "Master", "Học bổng cũ.")
    # Người duyệt xác nhận trang không ghi hạn và IELTS
    denied = to_row(blank, OLD, {"raw": {"deadlines": [], "minIelts": []}}, TODAY)
    assert denied.deadline is None and denied.min_ielts is None
    assert "Hạn nộp: chưa công bố" in denied.key_info


def test_new_award_links_to_its_official_page_and_uses_only_verified_text():
    row = to_row(FRESH, None, {"texts": TEXTS}, TODAY)
    assert row.benefits == "- Miễn học phí" and row.eligibility is None and row.min_gpa == 2.8
    chunks, report = prepare([row], None, TODAY)
    # Chữ ngắn do mình viết lại vẫn được nạp, không bị coi là bài cào hỏng
    assert {chunk.chunkId.split("#")[1] for chunk in chunks} == {"keyInfo", "benefits"}
    assert {chunk.url for chunk in chunks} == {"https://uni.example/a"} and not report.needsReviewIds


def test_awards_of_one_fund_with_the_same_benefits_are_all_kept():
    rows = [
        to_row({**FRESH, "scholarshipId": key, "title": f"Vela {key}"}, None, {"texts": TEXTS}, TODAY)
        for key in ("x", "y")
    ]
    assert prepare(rows, None, TODAY)[1].duplicateIds == []


def test_scoped_only_deadlines_keep_the_award_open_until_the_last_one():
    scoped = [{"date": "2027-01-05", "appliesTo": "Luật"}, {"date": "2027-04-01", "appliesTo": "Y"}]
    assert last_deadline({"deadlines": scoped}) == "2027-04-01"
    assert last_deadline({}) is None


def test_closed_round_that_recurs_is_shown_as_not_open_yet():
    past = {**FRESH, "deadlines": [{"date": "2026-10-01", "appliesTo": ""}]}
    chunk = key_info(past, None, {"recurring": True})
    assert "Hạn nộp: kỳ trước đã đóng ngày 01/10/2026" in chunk.text and chunk.deadline is None
    # Không rõ có kỳ sau thì là học bổng đã đóng, không vào chỉ mục
    assert prepare([to_row(past, None, {}, TODAY)], None, TODAY)[0] == []


def test_new_award_needs_an_official_page_and_something_checked():
    assert usable(FRESH, {}, TODAY)
    assert not usable({**FRESH, "officialUrl": None}, {}, TODAY)
    assert not usable({**FRESH, "eligibleForVietnam": False}, {}, TODAY)
    bare = {"scholarshipId": NEW_ID, "title": "Vela", "officialUrl": "https://uni.example/a"}
    assert not usable(bare, {"texts": {"eligibility": TEXTS["eligibility"]}}, TODAY)
    assert usable(bare, {"texts": TEXTS}, TODAY)
    # Bản thu thập ghi hạn đã qua mà máy chưa xác nhận: chờ người, không giới thiệu như đang mở
    late = [{"kind": "application", "date": "2026-10-01"}]
    assert not usable(bare, {"texts": TEXTS, "collected": late}, TODAY)
    assert "chưa có hạn đã kiểm" in to_row(bare, None, {}, TODAY).key_info


def test_flatten_never_lets_a_waiting_value_through():
    fields = {
        "cycle": {"status": "autoApproved", "value": "2027", "sources": ["https://uni.example/a"]},
        "deadlines": {"status": "pending", "value": None, "sources": []},
        "degrees": {"status": "unsure", "value": ["PhD"], "sources": []},
    }
    record = {"scholarshipId": "a", "title": "Alba", "fields": fields}
    flat = flatten(record, OLD)
    assert flat["cycle"] == "2027" and flat["reviewStatus"] == "autoApproved"
    assert "deadlines" not in flat and "degrees" not in flat
    assert flatten({**record, "fields": {}}, OLD)["reviewStatus"] == "pending"


def test_links_are_shown_as_published():
    merged = {**RECORD, "officialUrl": "https://uni.example/a", "applicationUrl": None}
    shown = restore_links(merged, {"officialUrl": "https://www.uni.example/a/", "applicationUrl": None})
    assert shown["officialUrl"] == "https://www.uni.example/a/" and shown["applicationUrl"] is None


def test_award_with_two_degrees_matches_either_filter(client, tmp_path):
    chunks, _ = prepare([to_row(FRESH, None, {"texts": TEXTS}, TODAY)], None, TODAY)
    encoder = MockEncoder()
    encode_chunks(chunks, encoder, tmp_path / "v.parquet")
    load_index(client, chunks, tmp_path / "v.parquet", None, "other")
    query = encoder.encode(["Vela"])[0]
    for degree, count in (("Bachelor", len(chunks)), ("Master", len(chunks)), ("PhD", 0)):
        found = hybrid_search(client, query, {"degree": [degree, "Any"]}, name="other")
        assert len(found) == count
    assert hybrid_search(client, query, name="other")[0].degree == "Bachelor, Master"
    assert not client.collection_exists("scholarsgo")


def test_each_version_has_its_own_collection_and_connection(monkeypatch):
    opened = {}
    monkeypatch.setattr(psycopg, "connect", lambda url, **options: opened.update(url=url, **options))
    plain = Settings(database_url="postgresql://x", data_version="")
    factory.connector(plain)()
    assert plain.collection == "scholarsgo" and opened == {"url": "postgresql://x"}
    enriched = Settings(database_url="postgresql://x", data_version="v2")
    factory.connector(enriched)()
    assert enriched.collection == "scholarsgo_v2" and opened["options"] == "-c search_path=v2,public"
    with pytest.raises(ValueError):
        Settings(data_version="v2; DROP")


def test_enriched_version_is_never_overwritten_by_express(monkeypatch):
    monkeypatch.setenv("DATA_VERSION", "v2")
    for command in (["refresh"], ["syncDb"]):
        with pytest.raises(SystemExit, match="v2"):
            main(command)
    monkeypatch.setenv("DATA_VERSION", "")
    with pytest.raises(SystemExit, match="DATA_VERSION=v2"):
        main(["loadV2"])


def test_build_command(tmp_path, monkeypatch):
    from chatbot.cli import build_v2

    def field(value):
        return {"status": "autoApproved", "value": value, "sources": ["https://uni.example/a"]}

    kept = {**OLD, "id": str(uuid.UUID(int=3)), "title": "Chưa có trang"}
    ended = {**OLD, "id": str(uuid.UUID(int=5)), "title": "Đã hết hạn", "deadline": "2020-01-01"}
    files = {
        "version": {
            "scholarships": [OLD, kept, ended],
            "points": [{"payload": {"scholarshipId": row["id"]}} for row in (OLD, kept)],
        },
        "approved": [{"scholarshipId": OLD_ID, "title": "Alba", "fields": {"cycle": field("2027")}}],
        "expansion": [
            {
                "scholarshipId": NEW_ID, "title": "Vela Award", "provider": None, "country": "Japan",
                "recurring": None, "texts": TEXTS,
                "fields": {"officialUrl": field("https://uni.example/a"), "degrees": field(["PhD"])},
            },
            {
                "scholarshipId": str(uuid.UUID(int=4)), "title": "Lyra Award", "provider": None,
                "country": "Japan", "recurring": None, "texts": {}, "fields": {},
            },
        ],
        "collected": [],
    }  # fmt: skip
    for name, data in files.items():
        (tmp_path / f"{name}.json").write_text(json.dumps(data), encoding="utf-8")
    monkeypatch.setattr(build_v2, "OUT", tmp_path)
    options = [part for name in files for part in (f"--{name}", str(tmp_path / f"{name}.json"))]
    main(["buildV2", *options, "--handbook", str(tmp_path), "--out", str(tmp_path / "v2")])
    report = json.loads((tmp_path / "v2Build.json").read_text(encoding="utf-8"))
    assert (report["rows"], report["indexedNew"], report["waitingForPerson"]) == (4, 1, 1)
    (tmp_path / "v2Hold.json").write_text(
        json.dumps({OLD_ID: "kỳ này không có", kept["id"]: "ngừng"}), "utf-8"
    )
    main(["buildV2", *options, "--hold", str(tmp_path / "v2Hold.json"), "--handbook", str(tmp_path),
          "--out", str(tmp_path / "held")])  # fmt: skip
    held = json.loads((tmp_path / "v2Build.json").read_text(encoding="utf-8"))
    assert (held["rows"], held["indexed"], held["waitingForPerson"]) == (2, 1, 2)
    # Học bổng v1 đã hết hạn: còn trong bảng, không vào index
    assert (report["closed"], report["indexed"]) == (1, 3)
    assert report["countries"] == {"Sweden": 2, "Japan": 1}


def test_versions_live_side_by_side_on_real_postgres(pg_connect, sample_rows):
    with pg_connect() as connection, connection.cursor() as cursor:
        base = connection.execute("SELECT current_schema()").fetchone()[0]
        sync_rows(cursor, sample_rows)
    version = f"{base}_v2"

    def connect():
        connection = pg_connect()
        connection.execute(f"SET search_path = {version}, {base}")
        return connection

    try:
        with pg_connect() as connection:
            create_schema(connection, version, base)
        rows = [to_row(RECORD, OLD, {}, TODAY), to_row(FRESH, None, {"texts": TEXTS}, TODAY)]
        with connect() as connection, connection.cursor() as cursor:
            assert replace_rows(cursor, rows) == 2
        with pg_connect() as connection:
            # Chạy lại vẫn được, và lần dựng sau bỏ hẳn học bổng không còn trong danh sách
            connection.execute(f"ALTER TABLE {version}.programs DROP COLUMN page_partial")
            create_schema(connection, version, base)
            assert connection.execute(
                "SELECT is_nullable, column_default FROM information_schema.columns "
                "WHERE table_schema = %s AND table_name = 'programs' AND column_name = 'page_partial'",
                (version,),
            ).fetchone() == ("NO", "false")
        with connect() as connection, connection.cursor() as cursor:
            assert replace_rows(cursor, rows[1:]) == 1
            assert cursor.execute(f"SELECT count(*) FROM {base}.scholarships").fetchone()[0] == 20
        ask = Understanding(
            rewrittenVi="học bổng Vela", queryEn="Vela", intent="sql", filters=Filters(degree="Bachelor")
        )
        docs = run_tool(connect, ask, TODAY)
        assert [doc.url for doc in docs] == ["https://uni.example/a"]
        assert "01/03/2027 (Y khoa)" in docs[0].text and "Quyền lợi: - Miễn học phí" in docs[0].text
        assert run_tool(connect, ask.model_copy(update={"filters": Filters(degree="PhD"),
                        "rewrittenVi": "học bổng", "queryEn": "awards"}), TODAY) == []  # fmt: skip
    finally:
        with pg_connect() as connection:
            connection.execute(f"DROP SCHEMA IF EXISTS {version} CASCADE")


@pytest.mark.parametrize(
    ("value", "shown"), [(1_000_000, "1,000,000 KRW"), (3_200_000.0, "3,200,000 KRW"), (992.5, "992.5 KRW")]
)
def test_large_amounts_are_written_in_full(value, shown):
    assert key_lines({"amounts": [{"value": value, "unit": "KRW"}]})["Giá trị"] == shown


def test_hiding_one_of_two_duplicates_keeps_the_other():
    from chatbot.cli.build_v2 import build_rows

    def record(key):
        link = {"status": "approved", "value": "https://uni.example/a", "sources": ["https://uni.example/a"]}
        degree = {"status": "approved", "value": ["Master"], "sources": ["https://uni.example/a"]}
        about = {"scholarshipId": key, "title": "Vela Award", "provider": None, "country": "Japan"}
        return {
            **about,
            "recurring": None,
            "texts": TEXTS,
            "fields": {"officialUrl": link, "degrees": degree},
        }

    pair = [record(OLD_ID), record(NEW_ID)]
    assert len(build_rows({}, [], pair, {}, TODAY)["rows"]) == 1
    for hidden, kept in ((OLD_ID, NEW_ID), (NEW_ID, OLD_ID)):
        built = build_rows({}, [], pair, {}, TODAY, {hidden: "trùng"})
        assert [row.id for row in built["rows"]] == [kept] and built["waiting"] == [hidden]
