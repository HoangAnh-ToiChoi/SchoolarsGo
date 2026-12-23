from datetime import date, datetime
from decimal import Decimal

import pytest

from chatbot.data.open_filter import OPEN_SQL, is_open
from chatbot.data.sync_db import sync_rows
from chatbot.retrieval.sql_tools import (
    by_id_query,
    choose_tool,
    make_search_sql,
    run_tool,
    search_query,
    to_doc,
)
from chatbot.schemas.chat import Filters, Understanding
from tests.conftest import TODAY, fixture_id

INJECTION = "Japan'; DROP TABLE scholarships; --"


def understanding(text: str = "học bổng", **filters) -> Understanding:
    return Understanding(rewrittenVi=text, queryEn=text, intent="sql", filters=filters)


def test_search_query_uses_placeholders_only():
    after = date(2027, 1, 1)
    filters = Filters(country=INJECTION, degree="Master", deadlineAfter=after, maxIelts=6.5, maxGpa=3.2)
    sql, params = search_query(filters, TODAY)
    assert INJECTION not in sql and "Master" not in sql
    assert sql.count("%s") == len(params)
    assert params == [TODAY, [INJECTION.lower()], "Master", after, 6.5, 3.2, [INJECTION.lower()], 10]
    assert OPEN_SQL in sql and "SELECT *" not in sql and sql.endswith("LIMIT %s")


def test_search_query_without_filters_only_open_rule():
    sql, params = search_query(Filters(), TODAY)
    assert params == [TODAY, 10]
    assert "country" not in sql.split("WHERE")[1]


def test_asked_country_comes_before_international():
    sql, params = search_query(Filters(country="South Korea"), TODAY)
    assert sql.index("lower(country) = ANY(%s)) DESC") < sql.index("deadline ASC")
    assert params == [TODAY, ["south korea"], ["south korea"], 10]
    assert search_query(Filters(degree="PhD"), TODAY)[0].endswith(
        "ORDER BY deadline ASC NULLS LAST, title LIMIT %s"
    )


def test_europe_means_every_european_country():
    _, params = search_query(Filters(country="Europe"), TODAY)
    assert {"europe", "germany", "sweden"} <= set(params[1]) and "japan" not in params[1]
    assert search_query(Filters(country="Japan"), TODAY)[1][1] == ["japan"]


def test_by_id_query_is_parameterized():
    sql, params = by_id_query("deadline_of", INJECTION, TODAY)
    assert INJECTION not in sql and params == [INJECTION, TODAY]
    assert "LIMIT 1" in sql


@pytest.mark.parametrize(
    ("text", "scholarship_id", "tool"),
    [
        ("hạn nộp khi nào", "s-1", "deadline_of"),
        ("trị giá bao nhiêu", "s-1", "amount_of"),
        ("cần giấy tờ gì", "s-1", "requirements_of"),
        ("học bổng nào hợp với tôi", None, "search_scholarships"),
    ],
)
def test_choose_tool(text, scholarship_id, tool):
    assert choose_tool(understanding(text, scholarshipId=scholarship_id)) == tool


def test_record_becomes_doc_like_key_info():
    record = {
        "id": "a1", "slug": "chevening", "title": "Chevening", "provider": None, "country": "United Kingdom",
        "university": None, "degree": "Master", "field_of_study": None, "amount": Decimal("18000.00"),
        "currency": "GBP", "coverage": "Full", "deadline": datetime(2027, 11, 5), "intake": None,
        "language": None, "min_gpa": None, "min_ielts": Decimal("6.5"), "source_url": None, "is_active": True,
        "updated_at": datetime(2026, 12, 1, 3, 0), "benefits": "Toàn bộ học phí",
        "key_info": None, "public_url": None, "deadlines": None, "deadline_checked_at": None,
    }  # fmt: skip
    doc = to_doc(record, "amount_of", TODAY)
    assert (doc.url, doc.kind, doc.id) == ("/scholarships/chevening", "scholarship", "sql:a1#amount_of")
    assert "Hạn nộp: 05/11/2027" in doc.text and "Giá trị: 18,000 GBP" in doc.text
    assert doc.text.endswith("Quyền lợi: Toàn bộ học phí")


@pytest.fixture
def synced(pg_connect, sample_rows):
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, sample_rows)
    return pg_connect


def test_open_rule_in_sql_matches_python(synced, sample_rows):
    with synced() as connection:
        found = {
            str(r[0]) for r in connection.execute(f"SELECT id FROM scholarships WHERE {OPEN_SQL}", [TODAY])
        }
    assert found == {row.id for row in sample_rows if is_open(row, TODAY)}


def test_search_on_real_postgres_respects_filters(synced, sample_rows):
    docs = run_tool(synced, understanding(country="united kingdom", degree="Master"), TODAY)
    expected = [
        r for r in sample_rows if is_open(r, TODAY) and r.country in ("United Kingdom", "International")
    ]
    assert docs and len(docs) <= 10
    assert {d.id.split(":")[1].split("#")[0] for d in docs} <= {r.id for r in expected}


@pytest.mark.anyio
async def test_lookup_by_id_on_real_postgres(synced):
    search_sql = make_search_sql(synced, today=lambda: TODAY)
    docs = await search_sql(understanding("hạn nộp", scholarshipId=fixture_id("01")))
    assert [doc.id for doc in docs] == [f"sql:{fixture_id('01')}#deadline_of"]
    assert await search_sql(understanding("hạn nộp", scholarshipId="không-phải-uuid")) == []
