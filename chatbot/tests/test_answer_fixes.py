"""Code sửa từng dòng câu trả lời trước khi gửi."""

import pytest

from chatbot.llm.answer import make_complete
from chatbot.llm.answer_fixes import fix_line, vietnamese_numbers
from chatbot.schemas.chat import ChatRequest, NumberedDoc, ScholarshipFacts


def source(n: int, title: str, link: str | None = None, named: bool = False) -> NumberedDoc:
    facts = ScholarshipFacts(state="open", officialUrl=link)
    about = {"id": str(n), "title": title, "url": f"/{n}", "kind": "scholarship", "scholarshipId": str(n)}
    return NumberedDoc(n=n, text="", facts=facts, named=named, **about)


VELA = source(1, "Vela Research Award 2027", "https://vela.example/award", named=True)
ALBA = source(2, "Alba Scholarship")


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("Học phí 25 000 EUR", "Học phí 25.000 EUR"),
        ("Tối đa 1,200,000 JPY mỗi năm", "Tối đa 1.200.000 JPY mỗi năm"),
        ("IELTS 6,5 và GPA 3.2", "IELTS 6,5 và GPA 3.2"),
        ("Kỳ 2027 2028 của trường", "Kỳ 2027 2028 của trường"),
        ("Tuition of 25,000 EUR", "Tuition of 25,000 EUR"),
    ],
)
def test_vietnamese_numbers(line, expected):
    assert vietnamese_numbers(line) == expected


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("- **Vela Research Award**: hạn 15/01", "- **Vela Research Award**: hạn 15/01 [1]"),
        ("- **Vela Research Award** [1]", "- **Vela Research Award** [1]"),
        # Hai tên trong một dòng thì không đoán được ý nào của ai
        ("Vela Research Award và Alba Scholarship", "Vela Research Award và Alba Scholarship"),
        ("Hạn là 15/01 [7].", "Hạn là 15/01."),
    ],
)
def test_citations_point_at_real_sources(line, expected):
    assert fix_line(line, [VELA, ALBA]) == expected


def test_official_page_always_comes_with_its_link():
    line = fix_line("Bạn xem trên trang chính thức nhé.", [VELA])
    assert line == "Bạn xem trên trang chính thức (https://vela.example/award) nhé."
    # Không biết link hoặc đã có link thì để nguyên
    assert fix_line("Bạn xem trang chính thức nhé [2].", [VELA, ALBA]) == "Bạn xem trang chính thức nhé [2]."
    assert fix_line(line, [VELA]) == line


class FakeChat:
    name = "fake"

    def __init__(self, *tokens: str) -> None:
        self._tokens = tokens

    async def stream(self, messages):
        for token in self._tokens:
            yield token


async def answer(*tokens: str, docs=(VELA,), message: str = "Vela hạn khi nào?") -> list[str]:
    complete = make_complete(FakeChat(*tokens))
    return [token async for token in complete(ChatRequest(message=message), list(docs))]


@pytest.mark.anyio
async def test_unknown_links_and_repeated_citations_are_cleaned_in_whole_lines():
    tokens = await answer("Nộp tại https://la", ".example/x [1]", " [1]\n", "Xem thêm", ".")
    # Link lạ được thay bằng link chính thức có trong dữ liệu
    assert "".join(tokens) == "Nộp tại trang chính thức (https://vela.example/award) [1]\nXem thêm."
    # Vẫn đi từng chữ, dấu xuống dòng giữ nguyên
    assert tokens[0] == "Nộp " and tokens[-2:] == ["Xem ", "thêm."]
