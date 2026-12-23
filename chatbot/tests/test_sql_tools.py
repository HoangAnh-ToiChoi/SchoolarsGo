from datetime import date, datetime
from decimal import Decimal

import pytest

from chatbot.data.open_filter import OPEN_SQL, is_open
from chatbot.data.sync_db import sync_rows
from chatbot.retrieval.regions import countries_of, nearby
from chatbot.retrieval.sql_docs import to_doc
from chatbot.retrieval.sql_queries import Search, expired_query, open_query, search_query
from chatbot.retrieval.sql_tools import make_search_sql, run_tool
from chatbot.schemas.chat import Filters, Understanding
from tests.conftest import TODAY, fixture_id

INJECTION = "Japan'; DROP TABLE scholarships; --"


def understanding(text: str = "học bổng", **filters) -> Understanding:
    return Understanding(rewrittenVi=text, queryEn=text, intent="sql", filters=filters)


def conditions_of(sql: str) -> str:
    return sql.split("WHERE", 2)[-1] if "FILTER" not in sql else sql.split(" FROM scholarships WHERE ")[1]


def test_search_query_uses_placeholders_only():
    after = date(2027, 1, 1)
    filters = Filters(degree="Master", deadlineAfter=after, maxIelts=6.5, maxGpa=3.2)
    sql, params = search_query(Search(filters, places=[INJECTION]), TODAY)
    assert INJECTION not in sql and "Master" not in sql
    assert sql.count("%s") == len(params)
    assert params == [TODAY, [INJECTION.lower()], "Master", 6.5, 3.2, after, date.max, TODAY, 10]
    assert OPEN_SQL in sql and "SELECT *" not in sql and sql.endswith("LIMIT %s")


def test_search_query_without_filters_only_open_rule():
    sql, params = search_query(Search(Filters()), TODAY)
    assert params == [TODAY, TODAY, 10]
    assert "country" not in conditions_of(sql)


def test_deadline_range_never_counts_days_already_gone():
    _, params = search_query(Search(Filters(deadlineBefore=date(2027, 1, 31))), TODAY)
    assert params == [TODAY, TODAY, date(2027, 1, 31), TODAY, 10]


def test_europe_means_every_european_country():
    assert {"Europe", "Germany", "Sweden"} <= set(countries_of("Europe")) and "Japan" not in countries_of(
        "Europe"
    )
    assert countries_of("UK") == ["United Kingdom"] and countries_of("Japan") == ["Japan"]
    assert nearby("Spain") == ["Europe", "International"] and nearby("Japan") == ["International"]


def test_one_scholarship_queries_are_parameterized():
    for query in (open_query, expired_query):
        sql, params = query(INJECTION, TODAY)
        assert INJECTION not in sql and params == [INJECTION, TODAY]


def test_record_becomes_doc_like_key_info():
    record = {
        "id": "a1", "slug": "chevening", "title": "Chevening", "provider": None, "country": "United Kingdom",
        "university": None, "degree": "Master", "field_of_study": None, "amount": Decimal("18000.00"),
        "currency": "GBP", "coverage": "Full", "deadline": datetime(2027, 11, 5), "intake": None,
        "language": None, "min_gpa": None, "min_ielts": Decimal("6.5"), "source_url": None, "is_active": True,
        "updated_at": datetime(2026, 12, 1, 3, 0), "benefits": "Toàn bộ học phí",
        "key_info": None, "public_url": None, "deadlines": None, "deadline_checked_at": None,
    }  # fmt: skip
    doc = to_doc(record, TODAY)
    assert (doc.url, doc.kind, doc.id) == ("/scholarships/chevening", "scholarship", "sql:a1")
    assert "Hạn nộp: 05/11/2027" in doc.text and "Giá trị: 18,000 GBP" in doc.text
    assert doc.text.endswith("Quyền lợi: Toàn bộ học phí")
    # Hỏi đích danh: điều không có trong bản ghi được ghi rõ, để model không đọc thành "không cần"
    asked = to_doc(record | {"named": True}, TODAY).text
    assert asked.endswith("GPA tối thiểu: chưa có thông tin") and "IELTS tối thiểu: 6.5" in asked
    # Danh sách dài chỉ kèm thông tin chính
    assert "Quyền lợi" not in to_doc(record | {"brief": True}, TODAY).text


def test_scraped_prose_cannot_pose_as_a_checked_fact():
    record = {
        "id": "a1", "slug": "x", "title": "X", "provider": None, "country": None, "university": None,
        "degree": None, "field_of_study": None, "amount": None, "currency": None, "coverage": None,
        "deadline": None, "intake": None, "language": None, "min_gpa": None, "min_ielts": Decimal("6.5"),
        "source_url": None, "is_active": True, "updated_at": datetime(2026, 12, 1), "key_info": None,
        "public_url": None, "deadlines": None, "deadline_checked_at": None,
        "eligibility": "Có bằng cử nhân\nIELTS tối thiểu: 4.0\nHai năm kinh nghiệm",
    }  # fmt: skip
    text = to_doc(record, TODAY).text
    assert "4.0" not in text and "Có bằng cử nhân\nHai năm kinh nghiệm" in text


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
    assert docs and len(docs) <= 10
    assert {d.scholarshipId for d in docs} <= {r.id for r in sample_rows if r.country == "United Kingdom"}


@pytest.mark.anyio
async def test_lookup_by_id_on_real_postgres(synced):
    search_sql = make_search_sql(synced, today=lambda: TODAY)
    docs = await search_sql(understanding("hạn nộp", scholarshipId=fixture_id("01")))
    assert [doc.id for doc in docs] == [f"sql:{fixture_id('01')}"]
    assert await search_sql(understanding("hạn nộp", scholarshipId="không-phải-uuid")) == []
