import pytest

from chatbot.retrieval.question_kind import (
    asks_full,
    asks_list,
    asks_open,
    has_filters,
    has_limits,
    has_topic,
)
from chatbot.schemas.chat import Filters, Understanding


def ask(text: str, **filters) -> Understanding:
    return Understanding(rewrittenVi=text, queryEn="", intent="sql", filters=filters)


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Có học bổng nào ở Nhật cho bậc thạc sĩ không?", True),
        ("Liệt kê học bổng toàn phần", True),
        ("Vela còn những học bổng khác không?", True),
        ("Học bổng thạc sĩ ở Đức có những cái nào?", True),
        ("Học bổng Vela hạn khi nào?", False),
        ("Nên chọn học bổng nào giữa Vela và Alba?", False),
        ("So sánh các học bổng Vela và Alba", False),
    ],
)
def test_asks_list(text, expected):
    assert asks_list(ask(text)) is expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Trung Quốc còn học bổng nào nộp được không?", True),
        ("Học bổng nào đang mở ở Úc?", True),
        ("Học bổng nào sắp hết hạn?", True),
        ("IELTS 6.5 thì có thể nộp những học bổng nào?", True),
        ("Có học bổng nào ở Hungary không?", False),
    ],
)
def test_asks_open(text, expected):
    assert asks_open(ask(text)) is expected


def test_a_deadline_range_means_the_asker_wants_to_apply():
    assert asks_open(ask("Học bổng hạn tháng 1", deadlineBefore="2027-01-31"))


def test_asks_full():
    assert asks_full(ask("Học bổng toàn phần ở Anh")) and not asks_full(ask("Học bổng ở Anh"))


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("scholarships in Japan for master's degree", False),
        ("open fully funded scholarships Japan 2027", False),
        ("agriculture scholarships in Japan", True),
        ("Japan scholarships for women in STEM", True),
    ],
)
def test_has_topic(query, expected):
    question = Understanding(rewrittenVi="x", queryEn=query, intent="hybrid", filters={"country": "Japan"})
    assert has_topic(question) is expected


def test_only_dates_and_scores_need_the_sql_branch():
    assert has_filters(Filters(country="Japan")) and not has_limits(Filters(country="Japan", degree="Master"))
    assert has_limits(Filters(maxIelts=6.5)) and not has_filters(Filters(scholarshipId="s-1"))
