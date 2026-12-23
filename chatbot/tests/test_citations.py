import pytest

from chatbot.llm.answer import make_complete
from chatbot.llm.citations import CitationRewriter
from chatbot.schemas.chat import ChatRequest, NumberedDoc

pytestmark = pytest.mark.anyio


def rewrite(tokens: list[str]) -> str:
    rewriter = CitationRewriter()
    return "".join(rewriter.feed(t) for t in tokens) + rewriter.flush()


def test_tag_split_across_tokens_becomes_number():
    tokens = ["Theo tài liệu ", "<", "source", ' n="', "1", '">', " và ", '<source n="2" title="A">', "."]
    assert rewrite(tokens) == "Theo tài liệu [1] và [2]."


def test_closing_tag_is_dropped():
    tokens = ['Ý chính <source n="3">', "nội dung", "</sou", "rce>", " hết"]
    assert rewrite(tokens) == "Ý chính [3]nội dung hết"


@pytest.mark.parametrize(
    ("tokens", "expected"),
    [
        (["Hạn 15/01 ", "【", "1", "】", "."], "Hạn 15/01 [1]."),
        (["Hạn 15/01 【1†L3", "-L5】 nhé"], "Hạn 15/01 [1] nhé"),
        (["Cả hai [1", ", 2]", " đều mở"], "Cả hai [1][2] đều mở"),
        (["Xem [trang", " này](https://a.b)"], "Xem [trang này](https://a.b)"),
        (["Còn [", "3"], "Còn [3"),
    ],
)
def test_other_citation_styles_become_plain_numbers(tokens, expected):
    assert rewrite(tokens) == expected


def test_plain_angle_brackets_are_kept():
    assert rewrite(["GPA ", "<", " 3.0", " và <b>đậm</b>", " <so"]) == "GPA < 3.0 và <b>đậm</b> <so"


def test_existing_bracket_citation_unchanged():
    assert rewrite(["Hạn nộp 31/12 [1]."]) == "Hạn nộp 31/12 [1]."


def test_unclosed_long_tag_is_released():
    text = "<source " + "x" * 300
    assert rewrite([text[:100], text[100:]]) == text


class FakeChat:
    def __init__(self, tokens: list[str]) -> None:
        self.tokens = tokens

    async def stream(self, messages):
        for token in self.tokens:
            yield token


async def test_complete_streams_rewritten_tokens():
    complete = make_complete(FakeChat(["Xem ", "<source", ' n="1">', "", " nhé"]))
    source = NumberedDoc(n=1, id="a", title="A", url="/a", kind="handbook", text="")
    tokens = [t async for t in complete(ChatRequest(message="x"), [source])]
    assert "".join(tokens) == "Xem [1] nhé"
    assert all(tokens)
