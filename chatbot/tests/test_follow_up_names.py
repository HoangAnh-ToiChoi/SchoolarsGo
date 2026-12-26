"""Câu nối tiếp bị viết lại mất tên học bổng: nhánh SQL lấy lại tên người dùng nêu ở lượt trước.

Lỗi gặp ở lượt testV2: lượt đầu người dùng tự gõ tên, lượt sau hỏi "vậy ... thì sao", model viết lại thành câu
hỏi kiến thức chung, nhánh SQL không ra thẻ nào. Tên học bổng ở đây đều tự đặt.
"""

import pytest

from chatbot.data.sync_db import sync_rows
from chatbot.llm.understand import to_understanding
from chatbot.retrieval.sql_tools import run_tool
from chatbot.schemas.chat import ChatRequest, Doc, Turn, Understanding
from tests.conftest import TODAY

# (tên, nước, hạn, còn hoạt động)
ROWS = [
    ("Zenta Research Grant", "Sweden", "2027-03-15", True),
    ("Zenta Travel Award", "Sweden", "2026-11-01", False),
    ("Ipsum KLMN Fellowship", "Japan", "2027-05-01", True),
    ("Dolor Scholarship", "Canada", "2027-04-01", True),
]
GENERAL = ("Yêu cầu IELTS tối thiểu là bao nhiêu?", "What is the minimum IELTS requirement?")


@pytest.fixture
def ask(pg_connect, sample_rows):
    base = sample_rows[0].model_copy(update={"degree": "Master", "key_info": None, "field_of_study": None})
    rows = []
    for number, (title, country, deadline, is_active) in enumerate(ROWS):
        named = {"id": f"00000000-0000-4000-8000-0000000009{number:02d}", "slug": f"follow-{number}"}
        fields = {"title": title, "country": country, "deadline": deadline, "is_active": is_active}
        rows.append(base.model_copy(update={**named, **fields}))
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, rows)

    def run(previous: str, vietnamese: str, english: str, intent: str = "rag", **filters) -> list[Doc]:
        fields = {"rewrittenVi": vietnamese, "queryEn": english, "intent": intent, "previous": previous}
        return run_tool(pg_connect, Understanding(**fields, filters=filters), TODAY)

    return run


def understood(previous: str, message: str = "vậy IELTS thì sao") -> Understanding:
    history = [Turn(role="user", content=previous), Turn(role="assistant", content="Hạn nộp là 15/03/2027.")]
    data = {"rewrittenVi": GENERAL[0], "queryEn": GENERAL[1], "intent": "rag", "filters": {}}
    return to_understanding(data, ChatRequest(message=message, history=history))


@pytest.mark.parametrize(
    ("previous", "names"),
    [
        ("Zenta Research Grant han nop khi nao", "Zenta Research Grant"),
        ("hạn nộp của Ipsum KLMN Fellowship là khi nào?", "Ipsum KLMN Fellowship"),
        ("học bổng iPSRS được bao nhiêu", "iPSRS"),
        # Gõ toàn chữ thường thì không đoán: chữ không dấu dễ trùng nhầm tiêu đề
        ("zenta research grant han nop khi nao", ""),
        ("hạn nộp khi nào", ""),
    ],
)
def test_capitalised_words_of_the_previous_question_are_kept(previous, names):
    assert understood(previous).previous == names


def test_first_question_carries_nothing():
    data = {"rewrittenVi": GENERAL[0], "queryEn": GENERAL[1], "intent": "rag", "filters": {}}
    assert to_understanding(data, ChatRequest(message="IELTS bao nhiêu")).previous == ""


@pytest.mark.parametrize("intent", ["rag", "sql", "hybrid"])
def test_nameless_follow_up_gets_the_scholarship_named_before(ask, intent):
    found = ask("Zenta Research Grant", *GENERAL, intent)
    assert [doc.title for doc in found] == ["Zenta Research Grant"]
    assert found[0].named and found[0].totals is None


def test_follow_up_about_a_closed_scholarship_keeps_its_state(ask):
    found = ask("Zenta Travel Award", *GENERAL)
    assert [doc.title for doc in found] == ["Zenta Travel Award"]
    assert found[0].facts.state == "closed"


def test_rewrite_that_names_a_scholarship_wins_over_the_previous_turn(ask):
    english = "What is the minimum IELTS requirement of the Dolor Scholarship?"
    found = ask("Zenta Research Grant", "Học bổng Dolor Scholarship yêu cầu IELTS bao nhiêu?", english)
    assert [doc.title for doc in found] == ["Dolor Scholarship"]


def test_new_search_does_not_bring_back_the_previous_scholarship(ask):
    listed = ask(
        "Zenta Research Grant",
        "Có học bổng nào ở Nhật không?",
        "Any scholarships in Japan?",
        "sql",
        country="Japan",
    )
    assert [doc.title for doc in listed] == ["Ipsum KLMN Fellowship"]
    by_place = ask(
        "Zenta Research Grant", "Còn ở Canada thì sao?", "What about Canada?", "sql", country="Canada"
    )
    assert [doc.title for doc in by_place] == ["Dolor Scholarship"]
    by_money = ask(
        "Zenta Research Grant", "Học bổng từ 500 đô trở lên", "scholarships of 500 USD or more", "sql"
    )
    assert "Zenta Research Grant" not in [doc.title for doc in by_money if doc.named]


def test_words_that_match_no_title_change_nothing(ask):
    assert ask("FPT IELTS", *GENERAL) == []
    assert ask("", *GENERAL) == []
