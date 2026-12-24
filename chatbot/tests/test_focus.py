"""Câu đích danh chỉ giữ học bổng được hỏi; câu tìm danh sách thì không."""

import pytest

from chatbot.llm.understand import to_understanding
from chatbot.retrieval.focus import focus
from chatbot.retrieval.handbook import whole_section
from chatbot.schemas.chat import ChatRequest, Doc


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


ARTICLE = """# Bài mẫu

## Cách nhờ thư

### Bước một

Hỏi thầy cô trước.

### Bước hai

Gửi đủ tài liệu.

### Bước ba

Nhắc lại trước hạn.

## Mục khác

### Chuyện khác

Không liên quan.
"""


def test_two_parts_of_a_handbook_section_bring_the_whole_section(tmp_path):
    (tmp_path / "bai.md").write_text(ARTICLE, encoding="utf-8")

    def part(name: str, section: str = "Cách nhờ thư") -> Doc:
        return doc(None, "handbook").model_copy(update={"title": f"Bài mẫu › {section} › {name}"})

    found = [doc("a"), part("Bước ba"), part("Chuyện khác", "Mục khác"), part("Bước một")]
    whole = whole_section(found, tmp_path)
    assert [item.title.split(" › ")[-1] for item in whole] == [
        "x", "Bước một", "Bước hai", "Bước ba", "Chuyện khác",
    ]  # fmt: skip
    # Một đoạn lẻ chưa đủ để coi là câu hỏi về cả mục
    assert whole_section(found[:3], tmp_path) == found[:3]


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
