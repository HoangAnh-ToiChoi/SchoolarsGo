"""Câu tìm danh sách các học bổng đã hết hạn, qua Postgres thật.

Lỗi gặp ở lượt testV2: hỏi các bản đã đóng của một tên có nhiều học bổng thì nhận về các bản còn mở.
"""

from datetime import date, timedelta

import pytest

from chatbot.data.sync_db import sync_rows
from chatbot.retrieval.list_search import closed_period
from chatbot.retrieval.question_kind import asks_closed
from chatbot.retrieval.sql_tools import run_tool
from chatbot.schemas.chat import Doc, Filters, Understanding
from tests.conftest import TODAY

# (tên, nước, hạn, còn hoạt động)
ROWS = [
    ("Zenta Excellence Scholarship", "Sweden", "2027-02-10", True),
    ("Zenta Research Grant", "Sweden", "2027-03-15", True),
    ("Zenta Travel Award", "Sweden", "2026-11-01", False),
    ("Zenta Summer Bursary", "Japan", "2026-10-01", False),
    ("Ipsum Fellowship", "Japan", "2027-05-01", True),
    ("Dolor Scholarship", "Canada", "2026-03-01", False),
]
CLOSED_ZENTA = {"Zenta Travel Award", "Zenta Summer Bursary"}


def asked(vietnamese: str, english: str = "", intent: str = "sql", **filters) -> Understanding:
    english = english or vietnamese
    return Understanding(rewrittenVi=vietnamese, queryEn=english, intent=intent, filters=filters)


@pytest.fixture
def ask(pg_connect, sample_rows):
    base = sample_rows[0].model_copy(update={"degree": "Master", "key_info": None, "field_of_study": None})
    rows = []
    for number, (title, country, deadline, is_active) in enumerate(ROWS):
        named = {"id": f"00000000-0000-4000-8000-0000000007{number:02d}", "slug": f"closed-{number}"}
        fields = {"title": title, "country": country, "deadline": deadline, "is_active": is_active}
        rows.append(base.model_copy(update={**named, **fields}))
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, rows)

    def run(vietnamese: str, english: str, intent: str = "sql", **filters) -> list[Doc]:
        return run_tool(pg_connect, asked(vietnamese, english, intent, **filters), TODAY)

    return run


@pytest.mark.parametrize(
    ("vietnamese", "english", "intent"),
    [
        ("Những học bổng Zenta nào đã hết hạn?", "Which Zenta scholarships have expired?", "sql"),
        ("Những học bổng Zenta nào đã hết hạn?", "Which Zenta scholarships have expired?", "rag"),
        ("Học bổng Zenta nào đã đóng rồi?", "Which Zenta scholarships are already closed?", "sql"),
        ("Các học bổng Zenta đã hết hạn nộp?", "Zenta scholarships whose deadline has passed", "sql"),
        ("Liệt kê học bổng Zenta hết hạn rồi", "List expired Zenta scholarships", "sql"),
    ],
)  # fmt: skip
def test_closed_ones_of_a_shared_name_are_the_closed_ones(ask, vietnamese, english, intent):
    found = ask(vietnamese, english, intent)
    assert {doc.title for doc in found} == CLOSED_ZENTA
    # Số đếm có cả bản còn mở, để câu mở đầu không nói là tên này không còn học bổng nào
    assert (found[0].totals.open, found[0].totals.closed) == (2, 2)


def test_a_deadline_before_today_does_not_empty_the_closed_list(ask):
    """Model có lần ghi "đã hết hạn" thành deadlineBefore = hôm nay."""
    english = "Which Zenta scholarships have expired?"
    found = ask("Những học bổng Zenta nào đã hết hạn?", english, deadlineBefore=TODAY.isoformat())
    assert {doc.title for doc in found} == CLOSED_ZENTA
    late = ask("Những học bổng Zenta nào đã hết hạn?", english, deadlineBefore="2027-06-30")
    assert {doc.title for doc in late} == CLOSED_ZENTA
    since = ask("Học bổng nào đã hết hạn từ tháng 10?", "Which scholarships expired since October?",
                deadlineAfter="2026-10-15")  # fmt: skip
    assert [doc.title for doc in since] == ["Zenta Travel Award"]


@pytest.mark.parametrize("intent", ["sql", "rag", "hybrid"])
def test_shared_name_said_to_be_closed_is_a_closed_list_without_list_words(ask, intent):
    """Như lượt testV2: câu không có "những", "nào", bộ lọc ghi hạn trước hôm nay, tên chung có bản còn mở."""
    english = "Zenta scholarships whose application deadline has already passed"
    found = ask("Học bổng Zenta đã hết hạn nộp rồi", english, intent, deadlineBefore=TODAY.isoformat())
    assert {doc.title for doc in found} == CLOSED_ZENTA
    assert (found[0].totals.open, found[0].totals.closed) == (2, 2)


def test_comparing_two_named_scholarships_is_not_a_closed_list(ask):
    vietnamese = "So sánh Zenta Research Grant và Zenta Travel Award, cái nào đã hết hạn rồi?"
    english = "Compare Zenta Research Grant and Zenta Travel Award: which one has expired?"
    found = ask(vietnamese, english)
    assert {doc.title for doc in found} == {"Zenta Research Grant", "Zenta Travel Award"}
    assert all(doc.totals is None for doc in found)


def test_a_name_with_nothing_closed_says_so_with_the_open_ones(ask):
    found = ask("Những học bổng Ipsum nào đã hết hạn?", "Which Ipsum scholarships have expired?")
    assert [doc.title for doc in found] == ["Ipsum Fellowship"]
    assert (found[0].totals.open, found[0].totals.closed) == (1, 0)


def test_asking_whether_one_scholarship_closed_is_not_a_closed_list(ask):
    found = ask("Học bổng Zenta Travel Award đã hết hạn chưa?", "Has the Zenta Travel Award expired?")
    assert [doc.title for doc in found] == ["Zenta Travel Award"] and found[0].totals is None


@pytest.mark.parametrize(
    ("vietnamese", "english", "country"),
    [
        ("Học bổng nào ở Thụy Điển sắp hết hạn rồi?", "Sweden scholarships closing soon", "Sweden"),
        ("Có học bổng nào ở Thụy Điển sắp đóng rồi không?", "Sweden scholarships closing soon", "Sweden"),
        ("Học bổng Zenta nào sắp hết hạn rồi?", "Zenta scholarships closing soon", None),
    ],
)
def test_closing_soon_is_not_a_closed_list(ask, vietnamese, english, country):
    """Lượt kiểm thử độc lập: "sắp hết hạn rồi" bị coi là "hết hạn rồi" nên trả về danh sách đã đóng."""
    found = ask(vietnamese, english, **({"country": country} if country else {}))
    assert {doc.title for doc in found} == {"Zenta Excellence Scholarship", "Zenta Research Grant"}
    assert not any(doc.facts.state == "closed" for doc in found)


def test_a_closed_name_then_asking_for_others_lists_the_others(ask):
    """Câu "X hết hạn rồi, có học bổng nào khác ở Nhật không?": chữ "hết hạn rồi" nói về X, không lọc gì."""
    vietnamese = "Dolor Scholarship hết hạn rồi, có học bổng nào khác ở Nhật không?"
    english = "Dolor Scholarship has expired, are there other scholarships in Japan?"
    found = ask(vietnamese, english, country="Japan")
    assert [doc.title for doc in found[:2]] == ["Dolor Scholarship", "Ipsum Fellowship"]
    # Không phải câu đếm do code viết cho riêng X
    assert all(doc.totals is None for doc in found)
    alone = ask("Dolor Scholarship đóng rồi, còn học bổng nào khác không?", "Dolor closed, any others?")
    assert [doc.title for doc in alone] == ["Dolor Scholarship"] and alone[0].totals is None


@pytest.mark.parametrize(
    ("question", "is_closed"),
    [
        ("Những học bổng nào đã hết hạn?", True),
        ("Học bổng nào vừa đóng?", True),
        ("Liệt kê học bổng hết hạn rồi", True),
        ("Học bổng nào không còn nhận hồ sơ?", True),
        ("Các học bổng đã ngừng nhận đơn", True),
        ("Những học bổng nào sắp hết hạn?", False),
        ("Học bổng nào sắp hết hạn rồi?", False),
        ("Có học bổng nào sắp đóng rồi không?", False),
        ("Học bổng nào gần hết hạn rồi?", False),
        ("Học bổng nào chuẩn bị đóng đơn rồi?", False),
        ("Học bổng nào ở Nhật hết hạn rồi?", True),
        ("Dolor Scholarship hết hạn rồi, có học bổng nào khác không?", False),
        ("Học bổng Dolor đã đóng rồi, còn học bổng nào ở Nhật đang mở không?", False),
        ("Dolor Scholarship đã hết hạn, có cái nào tương tự không?", False),
        ("Học bổng Zenta nào đã hết hạn, kể giúp mình các học bổng đó", True),
        ("Học bổng nào hết hạn trong tháng 3?", False),
        ("Học bổng nào chưa hết hạn?", False),
        ("Các học bổng ở Nhật đã hết hạn chưa?", False),
        ("Em đã đóng học phí thì có học bổng nào không?", False),
    ],
)
def test_wording_of_a_closed_list(question, is_closed):
    assert asks_closed(asked(question)) is is_closed


def test_closed_period_keeps_only_a_past_range():
    past = Filters(deadlineAfter=date(2026, 3, 1), deadlineBefore=date(2026, 3, 31))
    assert closed_period(past, TODAY) == past
    until_today = closed_period(Filters(country="Japan", deadlineBefore=TODAY), TODAY)
    assert until_today == Filters(country="Japan")
    since = closed_period(Filters(deadlineAfter=date(2026, 10, 15)), TODAY)
    assert since.deadlineBefore == TODAY - timedelta(days=1) and since.deadlineAfter == date(2026, 10, 15)
    assert closed_period(Filters(deadlineAfter=TODAY + timedelta(days=30)), TODAY) == Filters()
