"""Câu tìm danh sách qua Postgres thật: lọc rộng tới đâu, và khi nào thì không đưa danh sách ra."""

import pytest

from chatbot.data.sync_db import sync_rows
from chatbot.retrieval.sql_tools import run_tool
from chatbot.schemas.chat import Doc, Understanding
from tests.conftest import TODAY

# (tên, nước, hạn, còn hoạt động)
ROWS = [
    ("Alba Merit Scholarship", "Sweden", "2027-02-10", True),
    ("Northfield Global Scholarship", "Sweden", "2027-03-15", True),
    ("Vela Research Award", "Sweden", None, True),
    ("Loremia Prize", "Europe", "2027-04-01", True),
    ("Ipsum Fellowship", "Japan", "2027-05-01", True),
    ("Dolor Scholarship", "Canada", "2026-03-01", False),
]


@pytest.fixture
def ask(pg_connect, sample_rows):
    base = sample_rows[0].model_copy(update={"degree": "Master", "key_info": None, "field_of_study": None})
    rows = []
    for number, (title, country, deadline, is_active) in enumerate(ROWS):
        named = {"id": f"00000000-0000-4000-8000-0000000006{number:02d}", "slug": f"list-{number}"}
        fields = {"title": title, "country": country, "deadline": deadline, "is_active": is_active}
        rows.append(base.model_copy(update={**named, **fields}))
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, rows)

    def run(vietnamese: str, english: str, intent: str = "sql", **filters) -> list[Doc]:
        asked = Understanding(rewrittenVi=vietnamese, queryEn=english, intent=intent, filters=filters)
        return run_tool(pg_connect, asked, TODAY)

    return run


def titles(docs: list[Doc]) -> list[str]:
    return [doc.title for doc in docs]


@pytest.mark.parametrize(
    ("vietnamese", "english"),
    [
        ("Có những học bổng Zorbex nào ở Thụy Điển?", "What Zorbex scholarships are there in Sweden?"),
        ("có học bổng nào của quỹ zorbex ở thụy điển không", "scholarships from zorbex in Sweden"),
        ("Zorbex hiện có những học bổng nào?", "What scholarships does Zorbex currently offer?"),
    ],
)
def test_list_of_an_unknown_name_brings_no_other_scholarship(ask, vietnamese, english):
    assert ask(vietnamese, english, country="Sweden") == []


def test_a_name_that_only_describes_the_asker_does_not_empty_the_list(ask):
    english = "I study at FPT with GPA 3.2, are there any scholarships in Sweden?"
    found = ask("Mình học FPT, GPA 3.2, có học bổng nào ở Thụy Điển không?", english, country="Sweden")
    assert set(titles(found)) == {row[0] for row in ROWS[:3]}
    assert (found[0].totals.open, found[0].totals.undated) == (3, 1)


def test_question_with_only_a_place_is_a_list_even_when_read_as_rag(ask):
    found = ask("Học bổng Thụy Điển", "Sweden scholarships", intent="rag", country="Sweden")
    assert len(found) == 3 and found[0].totals.found == 3
    # Hỏi thêm điều bộ lọc không có thì để RAG tìm theo nghĩa
    assert ask("Học bổng Thụy Điển có trả vé máy bay", "Sweden airfare", intent="rag", country="Sweden") == []


def test_topic_leaves_the_list_to_rag(ask):
    asked = ("Học bổng nào ở Thụy Điển về nông nghiệp?", "agriculture scholarships in Sweden")
    assert ask(*asked, country="Sweden") == []
    # Còn điều kiện mà RAG không lọc được thì vẫn đưa, nhưng không đếm: số đó chưa tính tới ngành
    limited = ask(*asked, country="Sweden", deadlineBefore="2027-02-28")
    assert titles(limited) == ["Alba Merit Scholarship"] and limited[0].totals is None


def test_empty_date_range_returns_the_nearest_deadlines(ask):
    asked = ("Học bổng nào hết hạn trước 05/01/2027?", "scholarships closing before 5 January 2027")
    found = ask(*asked, deadlineBefore="2027-01-05")
    assert titles(found)[:2] == ["Alba Merit Scholarship", "Northfield Global Scholarship"]
    assert {doc.totals.missed for doc in found} == {"deadline"} and not found[0].totals.found


def test_country_without_scholarships_returns_the_wider_area(ask):
    found = ask("Có học bổng nào ở Tây Ban Nha không?", "Any scholarships in Spain?", country="Spain")
    assert titles(found) == ["Loremia Prize"] and found[0].totals.missed == "country"


def test_country_with_only_closed_scholarships_is_not_a_strange_name(ask):
    found = ask("Học bổng Canada", "Canada scholarships", country="Canada")
    assert titles(found) == ["Dolor Scholarship"]
    assert (found[0].totals.open, found[0].totals.closed) == (0, 1)
