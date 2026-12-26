"""Câu tìm danh sách theo mức tiền ("từ 100.000 yên trở lên"): đọc mức tiền bằng code rồi lọc ở Postgres thật.

Lỗi gặp ở lượt testV2: bộ lọc của bước hiểu câu hỏi không có trường số tiền, câu hỏi rơi xuống tìm theo nghĩa
và không ra học bổng nào. Tên học bổng ở đây đều tự đặt.
"""

import pytest

from chatbot.data.sync_db import sync_rows
from chatbot.llm.list_lines import list_answer
from chatbot.nodes.generate import number_docs
from chatbot.retrieval.amount_words import Amount, read_amount
from chatbot.retrieval.sql_tools import run_tool
from chatbot.schemas.chat import Doc, Understanding
from tests.conftest import TODAY

# (tên, nước, hạn, còn hoạt động, số tiền, mã tiền)
ROWS = [
    ("Sakura Monthly Grant", "Japan", "2027-02-10", True, 120000, "JPY"),
    ("Fuji Study Award", "Japan", "2027-03-15", True, 100000, "JPY"),
    ("Kyoto Small Bursary", "Japan", "2027-04-01", True, 30000, "JPY"),
    ("Edo Dollar Prize", "Japan", "2027-04-20", True, 150000, "USD"),
    ("Hokkaido Open Scholarship", "Japan", "2027-05-01", True, None, None),
    ("Nagoya Past Grant", "Japan", "2026-10-01", False, 200000, "JPY"),
    ("Alba Merit Scholarship", "Sweden", "2027-02-10", True, 150000, "JPY"),
]
IN_JAPAN = ["Sakura Monthly Grant", "Fuji Study Award", "Nagoya Past Grant"]


@pytest.fixture
def ask(pg_connect, sample_rows):
    base = sample_rows[0].model_copy(update={"degree": "Master", "key_info": None, "field_of_study": None})
    rows = []
    for number, (title, country, deadline, is_active, amount, currency) in enumerate(ROWS):
        named = {"id": f"00000000-0000-4000-8000-0000000008{number:02d}", "slug": f"amount-{number}"}
        fields = {"title": title, "country": country, "deadline": deadline, "is_active": is_active}
        rows.append(base.model_copy(update={**named, **fields, "amount": amount, "currency": currency}))
    with pg_connect() as connection, connection.cursor() as cursor:
        sync_rows(cursor, rows)

    def run(vietnamese: str, english: str, intent: str = "sql", **filters) -> list[Doc]:
        asked = Understanding(rewrittenVi=vietnamese, queryEn=english, intent=intent, filters=filters)
        return run_tool(pg_connect, asked, TODAY)

    return run


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Học bổng ở Nhật có giá trị từ 100.000 yên trở lên là gì?", Amount(100_000, "JPY")),
        ("Scholarships in Japan with value 100,000 JPY+", Amount(100_000, "JPY")),
        ("scholarships worth 100,000+ JPY in Japan", Amount(100_000, "JPY")),
        ("hoc bong tu 100.000 yen tro len", Amount(100_000, "JPY")),
        ("Which scholarships pay at least 1,000 EUR a month?", Amount(1_000, "EUR")),
        ("học bổng trên 100 triệu đồng", Amount(100_000_000, "VND")),
        ("học bổng từ 500 đô trở lên", Amount(500, "USD")),
        ("scholarships over $800 per month", Amount(800, "USD")),
        ("học bổng tối thiểu 1,5 triệu won", Amount(1_500_000, "KRW")),
        ("ít nhất 20k bảng Anh mỗi năm", Amount(20_000, "GBP")),
        ("học bổng hơn 1.000 đô la Úc", Amount(1_000, "AUD")),
        # Mức trần, khoảng, hoặc không nói là tối thiểu: để nguyên cho các bước khác
        ("học bổng dưới 100.000 yên", None),
        ("up to 100,000 JPY per month", None),
        ("học bổng 100.000 yên mỗi tháng", None),
        ("từ 100.000 yên đến 200.000 yên", None),
        ("từ 100.000 đến 200.000 yên", None),
        # Con số không phải tiền, chữ không dấu trùng tên tiền
        ("IELTS từ 6.5 trở lên", None),
        ("Học bổng từ 2027 do chính phủ Nhật cấp", None),
        ("Học bổng cần từ 2 bằng đại học trở lên", None),
        ("hạn nộp từ 15/1 đóng đơn", None),
        ("scholarships for students who won at least 2 awards", None),
    ],
)
def test_reading_the_least_amount_asked(text, expected):
    assert read_amount(text) == expected


@pytest.mark.parametrize(
    ("vietnamese", "english", "intent"),
    [
        # Như lượt testV2: câu không có chữ "những", "nào", model xếp là rag và chỉ điền nước
        (
            "Học bổng ở Nhật có giá trị từ 100.000 yên trở lên là gì?",
            "Japan scholarships 100,000 JPY+",
            "rag",
        ),
        ("Học bổng nào ở Nhật từ 100.000 yên trở lên?", "Which Japan scholarships pay 100,000+ JPY?", "sql"),
        ("Học bổng ở Nhật trị giá ít nhất 100.000 yên", "Japan scholarships of at least 100,000 yen", "sql"),
        ("Học bổng ở Nhật cấp tối thiểu 100.000 yên", "Japan awards giving a minimum of ¥100,000", "hybrid"),
    ],
)
def test_list_by_least_amount_keeps_only_matching_scholarships(ask, vietnamese, english, intent):
    found = ask(vietnamese, english, intent, country="Japan")
    # Thiếu mức, khác loại tiền, không ghi số tiền, ở nước khác: đều không kể là khớp
    assert [doc.title for doc in found] == IN_JAPAN
    totals = found[0].totals
    assert (totals.open, totals.closed, totals.unstated) == (2, 1, 1)
    assert (totals.asked, totals.needs) == ("ở Nhật Bản, có giá trị từ 100.000 JPY trở lên", "số tiền")


def test_list_answer_states_the_amount_asked_and_each_amount(ask):
    question = "Học bổng ở Nhật có giá trị từ 100.000 yên trở lên là gì?"
    found = ask(question, "Scholarships in Japan with value 100,000 JPY+", "rag", country="Japan")
    answer = list_answer(question, number_docs(found), TODAY)
    lines = [line for line in answer.splitlines() if line.startswith("- ")]
    assert "3 học bổng ở Nhật Bản, có giá trị từ 100.000 JPY trở lên" in answer.splitlines()[0]
    assert [line.split("**")[1] for line in lines] == IN_JAPAN
    assert "trị giá 120.000 JPY" in lines[0]
    assert "đã hết hạn" in lines[2]
    assert "Ngoài ra có 1 học bổng còn hạn hoặc chưa rõ hạn mà không ghi số tiền." in answer


def test_amount_without_country_searches_every_country(ask):
    found = ask("Học bổng từ 100.000 yên trở lên", "scholarships of 100,000 JPY or more")
    assert {doc.title for doc in found} == {*IN_JAPAN, "Alba Merit Scholarship"}


def test_no_scholarship_reaches_the_amount(ask):
    found = ask("Học bổng ở Nhật từ 500.000 yên trở lên", "Japan scholarships 500,000 JPY+", country="Japan")
    # Chỉ còn bản không ghi số tiền, kèm câu nói rõ là chưa thấy bản nào khớp
    assert [doc.title for doc in found] == ["Hokkaido Open Scholarship"]
    assert found[0].totals.missed.startswith("Mình chưa thấy học bổng nào")
    assert found[0].totals.found == 0


def test_named_scholarship_is_answered_about_itself(ask):
    english = "Is the Kyoto Small Bursary worth at least 100,000 JPY?"
    found = ask("Học bổng Kyoto Small Bursary có từ 100.000 yên trở lên không?", english, "rag")
    assert [doc.title for doc in found] == ["Kyoto Small Bursary"]
    assert found[0].totals is None


def test_question_about_money_without_a_least_amount_is_not_a_list(ask):
    english = "Do scholarships in Japan have a monthly stipend?"
    assert ask("Học bổng ở Nhật có trợ cấp hằng tháng không?", english, "rag", country="Japan") == []
