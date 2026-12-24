"""Câu tìm danh sách qua Postgres thật: lọc rộng tới đâu, và khi nào thì không đưa danh sách ra."""

import json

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
    assert found[0].totals.asked == "ở Thụy Điển, yêu cầu GPA không quá 3.2/4.0"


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
    assert not found[0].totals.found
    assert "không thấy học bổng nào có hạn nộp từ 21/12/2026 tới 05/01/2027" in found[0].totals.missed


def test_country_without_scholarships_returns_the_wider_area(ask):
    found = ask("Có học bổng nào ở Tây Ban Nha không?", "Any scholarships in Spain?", country="Spain")
    assert titles(found) == ["Loremia Prize"]
    assert "chưa thấy học bổng nào ghi rõ là học ở Tây Ban Nha" in found[0].totals.missed


def test_country_with_only_closed_scholarships_is_not_a_strange_name(ask):
    found = ask("Học bổng Canada", "Canada scholarships", country="Canada")
    assert titles(found) == ["Dolor Scholarship"]
    assert (found[0].totals.open, found[0].totals.closed) == (0, 1)


@pytest.mark.parametrize(
    ("vietnamese", "english", "filters"),
    [
        ("Học bổng nào có trợ cấp hằng tháng?", "Which scholarships offer a monthly stipend?", {}),
        ("Học bổng nào yêu cầu IELTS?", "Which scholarships require IELTS?", {}),
        ("Có những học bổng MBA nào?", "What MBA scholarships are available?", {"degree": "Master"}),
        ("Có những học bổng nào nhập học năm 2028?", "What scholarships are for 2028 admission?", {}),
        ("Có học bổng nào ở Nhật và Thụy Điển?", "scholarships in Japan and Sweden", {"country": "Japan"}),
        ("Có học bổng cử nhân, thạc sĩ nào?", "bachelor and master scholarships", {"degree": "Master"}),
        ("Học bổng nào có hạn nộp muộn nhất?", "Which scholarships have the latest deadline?", {}),
    ],
)
def test_condition_the_filters_cannot_hold_leaves_the_list_to_rag(ask, vietnamese, english, filters):
    assert ask(vietnamese, english, **filters) == []


def test_conditions_the_model_dropped_are_read_back_from_the_question(ask):
    found = ask("Học bổng thạc sĩ ở châu Âu hạn tháng 2?", "European master's scholarships February deadline")
    assert titles(found) == ["Alba Merit Scholarship"]
    totals = found[0].totals
    assert totals.asked == "bậc thạc sĩ ở châu Âu, có hạn nộp từ 01/02/2027 tới 28/02/2027"
    assert titles(ask("Có học bổng nào ở Nhật?", "What scholarships are in Japan?")) == ["Ipsum Fellowship"]


def test_scholarships_of_the_country_are_not_denied_when_only_the_degree_is_missing(ask):
    asked = ("Có học bổng tiến sĩ nào ở Thụy Điển không?", "PhD scholarships in Sweden")
    found = ask(*asked, country="Sweden", degree="PhD")
    assert "Trong 3 học bổng ở Thụy Điển, mình chưa thấy cái nào ghi bậc tiến sĩ" in found[0].totals.missed
    # Có học bổng khớp nhưng đã đóng hết thì nói là đã đóng
    closed = ask("Canada còn học bổng nào mở không?", "Canada scholarships still open", country="Canada")
    assert titles(closed) == ["Dolor Scholarship"] and closed[0].totals.closed == 1


def test_a_past_period_lists_what_closed_in_it(ask):
    english = "Which scholarships closed in March 2026?"
    limits = {"deadlineAfter": "2026-03-01", "deadlineBefore": "2026-03-31"}
    found = ask("Học bổng nào đã hết hạn trong tháng 3/2026?", english, **limits)
    assert titles(found) == ["Dolor Scholarship"] and found[0].totals.closed == 1


def test_asking_for_closed_ones_still_counts_the_open_ones(ask):
    found = ask("Những học bổng nào đã hết hạn?", "Which scholarships have expired?")
    assert titles(found) == ["Dolor Scholarship"]
    assert (found[0].totals.open, found[0].totals.closed) == (5, 1)
    # "Đã hết hạn chưa" hỏi cả hai nhóm. Không có bản nào đã đóng thì kể bản còn mở
    asked = ("Các học bổng ở Thụy Điển đã hết hạn chưa?", "Have the scholarships in Sweden expired?")
    assert len(ask(*asked, country="Sweden")) == 3
    none = ask("Học bổng nào ở Thụy Điển đã đóng?", "Which scholarships in Sweden closed?", country="Sweden")
    assert len(none) == 3 and none[0].totals.closed == 0


def test_excluded_place_is_not_the_place_listed(ask):
    assert ask("Ngoài Nhật thì có học bổng nào?", "What scholarships are there besides Japan?") == []
    assert ask("Học bổng nào ngoài châu Âu?", "Which scholarships are outside Europe?") == []
    outside = ask("Học bổng thạc sĩ ngoài Nhật?", "master scholarships except Japan", degree="Master")
    assert outside == []


def test_english_text_that_kept_vietnamese_words_still_lists(ask):
    found = ask("Học bổng ở Thụy Điển cho thạc sĩ", "Thuy Dien scholarship thac si", "rag", country="Sweden",
                degree="Master")  # fmt: skip
    assert len(found) == 3 and found[0].totals.found == 3


def test_list_from_a_date_on_carries_that_date_to_the_lines(ask):
    english = "Which scholarships have a deadline from March 2027 onwards?"
    found = ask("Học bổng nào có hạn nộp từ tháng 3/2027 trở đi?", english, deadlineAfter="2027-03-01")
    assert titles(found) == ["Northfield Global Scholarship", "Loremia Prize", "Ipsum Fellowship"]
    assert found[0].totals.after == "2027-03-01"
    # Bước đo lưu tài liệu bằng model_dump() thường rồi ghi JSON: trường ngày kiểu date làm lệnh eval dừng
    assert json.dumps([doc.model_dump() for doc in found])
