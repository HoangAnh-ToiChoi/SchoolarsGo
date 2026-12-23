"""Câu đích danh chỉ giữ học bổng được hỏi; câu tìm danh sách thì không."""

import pytest

from chatbot.llm.understand import to_understanding
from chatbot.retrieval.focus import asks_list, focus
from chatbot.schemas.chat import ChatRequest, Doc, Understanding


def ask(text: str) -> Understanding:
    return Understanding(rewrittenVi=text, queryEn="", intent="sql")


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Có học bổng nào ở Nhật cho bậc thạc sĩ không?", True),
        ("Liệt kê học bổng toàn phần", True),
        ("Vela còn những học bổng khác không?", True),
        ("Học bổng Vela hạn khi nào?", False),
        ("Nên chọn học bổng nào giữa Vela và Alba?", False),
        ("So sánh các học bổng Vela và Alba", False),
    ],
)
def test_asks_list(text, expected):
    assert asks_list(ask(text)) is expected


def doc(key: str | None, kind: str = "scholarship", named: bool = False) -> Doc:
    return Doc(id=f"{kind}{key}", title="x", url="/x", kind=kind, text="", scholarshipId=key, named=named)


def test_focus_keeps_only_the_named_scholarship_and_the_handbook():
    rag = [doc("a"), doc("b"), doc(None, "handbook")]
    kept = focus([doc("a", named=True)], rag)
    assert [(item.scholarshipId, item.kind) for item in kept] == [
        ("a", "scholarship"),
        ("a", "scholarship"),
        (None, "handbook"),
    ]
    assert len(focus([doc("c")], rag)) == 4


@pytest.mark.parametrize(
    ("message", "expected"),
    [
        ("ielts dung duoc may nam", "rag"),
        ("bị bên hb lừa tiền thì sao", "rag"),
        ("nấu phở thế nào", "outOfScope"),
    ],
)
def test_study_questions_are_never_refused(message, expected):
    data = {"rewrittenVi": message, "queryEn": "x", "intent": "outOfScope", "filters": {}}
    assert to_understanding(data, ChatRequest(message=message)).intent == expected
