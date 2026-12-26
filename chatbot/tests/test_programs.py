"""programsOf và bảng programs. Phần nạp / duyệt chạy trên Postgres thật (có DATABASE_URL)."""

from datetime import datetime

import pytest
from psycopg.rows import dict_row

from chatbot.data.programs import PENDING_SQL, load_programs, review_programs
from chatbot.data.sync_db import sync_rows
from chatbot.graph.routing import choose_branch
from chatbot.nodes.generate import number_docs, sources_of
from chatbot.retrieval.programs import (
    INCOMPLETE,
    MAX_PROGRAMS,
    UNVERIFIED,
    asks_programs,
    page_doc,
    programs_query,
)
from chatbot.retrieval.sql_tools import run_tool
from chatbot.schemas.chat import Understanding
from tests.conftest import TODAY, fixture_id

URL = "https://uni.edu/courses"
SCHOLARSHIP = fixture_id("01")


def ask(text: str, intent: str = "sql", **filters) -> Understanding:
    return Understanding(rewrittenVi=text, queryEn="", intent=intent, filters=filters)


def program(name: str = "MSc Data Science", tuition: float = 24000, degree: str = "Master") -> dict:
    return {
        "name": name, "university": {"value": "Example University"}, "degree": {"value": degree},
        "tuition": {"value": tuition, "currency": "gbp", "period": "year"}, "intake": None,
        "minIelts": {"value": 6.5}, "minGpa": {"value": 75, "scale": 100},
        "deadline": {"value": "2027-06-30"}, "requirements": ["Hai thư giới thiệu"],
        "evidence": {"name": name},
    }  # fmt: skip


def page(*programs, sha: str = "h1", ids=(SCHOLARSHIP,), partial: bool = False) -> dict:
    return {
        "url": URL, "sha256": sha, "crawledAt": "2026-12-23T00:00:00+00:00",
        "partial": partial, "scholarshipIds": list(ids), "programs": list(programs),
    }  # fmt: skip


def db_row(**changes) -> dict:
    values = {
        "scholarship_id": SCHOLARSHIP, "university": "Example University", "program_name": "MSc Data Science",
        "degree": "Master", "tuition": 24000, "currency": "GBP", "tuition_period": "year", "intake": None,
        "min_ielts": 6.5, "min_gpa": 75, "gpa_scale": 100, "deadline": datetime(2026, 6, 30),
        "requirements": None, "source_url": URL, "crawled_at": datetime(2026, 12, 23), "needs_review": True,
        "page_partial": False,
    }  # fmt: skip
    return values | changes


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Học phí ngành Data Science là bao nhiêu?", True),
        ("Có những chương trình thạc sĩ nào?", True),
        ("Học bổng Chevening hạn nộp khi nào?", False),
        ("McCain Global Leaders Program là chương trình gì", False),
    ],
)
def test_asks_programs(text, expected):
    assert asks_programs(ask(text)) is expected


def test_rag_question_also_goes_to_sql():
    assert choose_branch({"understanding": ask("học phí ngành luật", "rag")}) == ["sql", "rag"]
    assert choose_branch({"understanding": ask("cần giấy tờ gì", "rag")}) == ["sql", "rag"]
    assert choose_branch({"understanding": ask("hạn nộp", "sql")}) == "sql"
    assert choose_branch({"understanding": ask("học phí", "outOfScope")}) == "outOfScope"


def test_query_is_parameterized():
    sql, params = programs_query(["x'; DROP TABLE programs; --"], TODAY)
    assert "DROP" not in sql and sql.count("%s") == len(params) and "rejected_at IS NULL" in sql


def test_unverified_label_reaches_the_source_card():
    mixed = page_doc([db_row(needs_review=False), db_row(program_name="MSc Statistics")], TODAY)
    card = sources_of(number_docs([mixed]))[0]
    assert card["title"] == f"{UNVERIFIED} Example University › Chương trình học"
    assert (card["url"], card["kind"]) == (URL, "programPage")
    assert "Chương trình: MSc Data Science\n" in mixed.text
    assert f"Chương trình: MSc Statistics {UNVERIFIED}" in mixed.text
    assert (
        "24,000 GBP mỗi năm" in mixed.text and "75/100" in mixed.text and "30/06/2026 (đã qua)" in mixed.text
    )
    assert UNVERIFIED not in page_doc([db_row(needs_review=False)], TODAY).model_dump_json()


@pytest.fixture
def database(pg_connect, sample_rows):
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, sample_rows)
    return pg_connect


def load(database, *pages):
    with database() as connection, connection.cursor(row_factory=dict_row) as cursor:
        return dict(load_programs(cursor, list(pages), "m"))


def decide(database, action, name):
    with database() as connection, connection.cursor(row_factory=dict_row) as cursor:
        row = cursor.execute(
            "SELECT id::text AS id FROM programs WHERE program_name = %s", (name,)
        ).fetchone()
        review_programs(cursor, {action: [row["id"][:8]]})


def rows(database) -> dict:
    with database() as connection:
        found = connection.execute("SELECT program_name, tuition, needs_review, rejected_at FROM programs")
        return {name: (float(fee), review, rejected is not None) for name, fee, review, rejected in found}


def test_reload_same_page_is_idempotent_and_keeps_decisions(database):
    first = page(program(), program("MSc Law"), program("MSc Art"))
    assert load(database, first) == {"new": 3}
    decide(database, "approve", "MSc Data Science")
    decide(database, "reject", "MSc Law")
    # Cùng trang, model trả khác: quyết định của người thắng, dòng chưa duyệt theo bản mới
    assert load(database, page(program(tuition=1), program("MSc Art", tuition=2))) == {
        "kept": 2,
        "changed": 1,
    }
    assert rows(database) == {
        "MSc Data Science": (24000, False, False),
        "MSc Law": (24000, True, True),
        "MSc Art": (2, True, False),
    }


def test_changed_page_asks_for_review_again(database):
    load(database, page(program(), program("MSc Law"), program("MSc Art")))
    for name in ("MSc Data Science", "MSc Law"):
        decide(database, "approve", name)
    done = load(database, page(program(tuition=25000), sha="h2"))
    assert done == {"changed": 1, "recheck": 1, "removed": 1}
    assert rows(database) == {"MSc Data Science": (25000, True, False), "MSc Law": (24000, True, False)}


def test_same_values_on_changed_page_stay_approved(database):
    load(database, page(program()))
    decide(database, "approve", "MSc Data Science")
    assert load(database, page(program(), sha="h2")) == {"kept": 1}
    assert rows(database) == {"MSc Data Science": (24000, False, False)}


def test_failed_page_and_unknown_scholarship_change_nothing(database):
    load(database, page(program()))
    failed = page() | {"programs": None}
    assert load(database, failed) == {"failedPages": 1}
    assert load(database, page(program(), ids=[fixture_id("ff")])) == {"unknownScholarship": 1}
    assert len(rows(database)) == 1


def test_ambiguous_review_code_writes_nothing(database):
    load(database, page(program(), program("MSc Law")))
    with database() as connection, connection.cursor(row_factory=dict_row) as cursor:
        assert len(cursor.execute(PENDING_SQL).fetchall()) == 2
        with pytest.raises(ValueError):
            review_programs(cursor, {"approve": [""]})


def test_programs_of_through_the_sql_branch(database):
    question = "Học phí ngành Law của học bổng này?"
    before = run_tool(database, ask(question, scholarshipId=SCHOLARSHIP), TODAY)
    # Bảng trống: kết quả y như khi chưa có Phần 4
    assert [doc.kind for doc in before] == ["scholarship"]
    assert run_tool(database, ask(question, "rag", scholarshipId=SCHOLARSHIP), TODAY) == []
    load(database, page(program(), program("MSc Law"), program("MSc Art")))
    decide(database, "reject", "MSc Art")
    after = run_tool(database, ask(question, scholarshipId=SCHOLARSHIP), TODAY)
    assert after[:-1] == before and after[-1].kind == "programPage"
    assert after[-1].text.index("MSc Law") < after[-1].text.index("MSc Data Science")
    assert "MSc Art" not in after[-1].text
    only = run_tool(database, ask(question, "rag", scholarshipId=SCHOLARSHIP), TODAY)
    assert only == after[-1:]
    assert run_tool(database, ask("hạn nộp", scholarshipId=SCHOLARSHIP), TODAY)[-1].kind == "scholarship"


def test_programs_follow_the_named_scholarship_unless_it_has_expired(database, sample_rows):
    question = f"Học phí các ngành của {sample_rows[0].title}?"
    load(database, page(program()))

    def pages() -> list[str]:
        found = run_tool(database, ask(question, "rag"), TODAY)
        return [doc.scholarshipId for doc in found if doc.kind == "programPage"]

    assert pages() == [SCHOLARSHIP]
    with database() as connection:
        connection.execute(
            "UPDATE scholarships SET deadline = '2026-01-01' WHERE id::text = %s", [SCHOLARSHIP]
        )
    assert pages() == []


def test_partial_list_is_announced_to_the_model(database):
    whole = page_doc([db_row()], TODAY)
    assert INCOMPLETE not in whole.text
    assert INCOMPLETE in page_doc([db_row(page_partial=True)], TODAY).text
    question = ask("có ngành nào", scholarshipId=SCHOLARSHIP)
    load(database, page(program()))
    assert INCOMPLETE not in run_tool(database, question, TODAY)[-1].text
    # Nạp lại cùng trang, cùng giá trị: cờ vẫn được cập nhật
    load(database, page(program(), partial=True))
    assert INCOMPLETE in run_tool(database, question, TODAY)[-1].text
    # Nhiều hơn số chương trình một thẻ chứa được thì cũng là chưa đủ
    load(database, page(*(program(f"MSc Field{n}") for n in range(MAX_PROGRAMS + 1)), sha="h2"))
    assert INCOMPLETE in run_tool(database, question, TODAY)[-1].text
