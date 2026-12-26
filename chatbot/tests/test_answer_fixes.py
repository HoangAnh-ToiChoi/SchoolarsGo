"""Code sửa từng dòng câu trả lời trước khi gửi."""

import pytest

from chatbot.llm.answer import make_complete
from chatbot.llm.answer_fixes import fix_line, vietnamese_numbers
from chatbot.llm.prompt import GUIDE_ONLY, answer_messages, strange_names
from chatbot.schemas.chat import ChatRequest, ListTotals, NumberedDoc, ScholarshipFacts
from tests.conftest import TODAY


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
        # Ghi nhầm số của học bổng khác, kể cả khi chỉ in đậm tên rút gọn
        ("- **Alba Scholarship**: hạn 15/01 [1]", "- **Alba Scholarship**: hạn 15/01 [2]"),
        ("- **Vela Research**: hạn 15/01 [2]", "- **Vela Research**: hạn 15/01 [1]"),
        ("- **IELTS**: 6.5 [2]", "- **IELTS**: 6.5 [2]"),
    ],
)
def test_citations_point_at_real_sources(line, expected):
    assert fix_line(line, [VELA, ALBA]) == expected


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("> - Hạn 15/01 [2]", "- Hạn 15/01 [2]"),
        ("Alba: chưa rõ hạn nộp – chưa rõ hạn nộp [2]", "Alba: chưa rõ hạn nộp [2]"),
        ("Xem trang chính thức để biết hạn: trang chính thức. [2]", "Xem trang chính thức để biết hạn. [2]"),
        ("Bạn xem trang chính thức tại trang chính thức [2].", "Bạn xem trang chính thức [2]."),
        # Hai vế khác nhau thì giữ
        ("Hạn 15/01/2027 – hạn 15/02/2027 [2]", "Hạn 15/01/2027 – hạn 15/02/2027 [2]"),
    ],
)
def test_repeated_and_leftover_words_are_dropped(line, expected):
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


@pytest.mark.anyio
async def test_line_that_only_repeats_a_link_is_dropped():
    tokens = await answer(
        "Xem https://vela.example/award [1].\nLink: https://vela.example/award/ [1]\nHết.", message="Vela?"
    )
    assert "".join(tokens) == "Xem https://vela.example/award [1].\nHết."


@pytest.mark.anyio
async def test_opening_waits_for_the_model():
    # Model không viết được chữ nào thì không gửi gì, để Express về chế độ cơ bản
    assert await answer("", docs=LISTED, message="Học bổng nào phù hợp với mình?") == []


@pytest.mark.anyio
async def test_deadline_is_never_called_a_lunar_date():
    vela = VELA.model_copy(update={"text": "Hạn nộp: 15/01/2027"})
    said = await answer("Hạn nộp là 15/01/2027 (theo lịch âm) [1]. Hạn 15/01/2027 âm lịch [1].", docs=(vela,))
    assert "".join(said) == "Hạn nộp là 15/01/2027 [1]. Hạn 15/01/2027 [1]."


@pytest.mark.anyio
async def test_link_cut_short_by_the_model_is_made_whole():
    link = "https://apply.vela.example/login?resumePath=/2027/award"
    vela = VELA.model_copy(update={"text": f"Link nộp đơn: {link}"})
    tokens = await answer("Nộp ở https://apply.vela.example/login?resume… [1].", docs=(vela,))
    assert "".join(tokens) == f"Nộp ở {link} [1]."


@pytest.mark.anyio
async def test_link_keeps_plain_hyphens():
    tokens = await answer("Xem https://vela.example/award\u2011one [1].", message="Vela?")
    assert "".join(tokens) == "Xem https://vela.example/award-one [1]."


LISTED = [
    source(n, f"Fund{n} Award").model_copy(update={"totals": ListTotals(open=3, undated=1, asked="ở Ý")})
    for n in (1, 2, 3)
]
LEAD = "Mình tìm thấy 3 học bổng ở Ý: 2 còn hạn nộp và 1 chưa rõ hạn nộp."


@pytest.mark.anyio
async def test_list_answer_starts_with_the_line_made_by_code():
    items = "- **Fund1 Award** [1]\n- **Fund2 Award** [2]\n- **Fund3 Award** [3]"
    ask = "Học bổng nào phù hợp với mình?"
    # Model viết thêm câu mở đầu của nó thì bỏ
    for said in (items, f"Dữ liệu chưa ghi.\n\n{items}"):
        assert "".join(await answer(said, docs=LISTED, message=ask)) == f"{LEAD}\n\n{items}"
    # Trả lời bằng một câu, không kể dòng nào: giữ nguyên chữ của model
    plain = "".join(await answer("Có, bạn nộp được.", docs=LISTED, message=ask))
    assert plain == f"{LEAD}\n\nCó, bạn nộp được."
    # Hỏi tiếng Anh thì không chen câu tiếng Việt do code viết
    english = "Which scholarships are the best for me?"
    assert "".join(await answer("Fund1 Award [1].", docs=LISTED, message=english)) == "Fund1 Award [1]."


def test_hints_name_what_no_document_mentions():
    prompt = answer_messages(ChatRequest(message="Học bổng mext và Vela hạn khi nào?"), [VELA], TODAY)
    assert "Không tài liệu nào ở trên nhắc tới: mext." in prompt[-1]["content"]
    assert strange_names("Học bổng ZORBEX ở Japan cần IELTS bao nhiêu?", [VELA]) == ["ZORBEX"]
    # Gõ không dấu thì chữ nào cũng không dấu: chỉ tính chữ viết hoa
    assert strange_names("hoc bong vela can gi", [VELA]) == []
    guide = VELA.model_copy(update={"kind": "handbook"})
    assert GUIDE_ONLY in answer_messages(ChatRequest(message="Viết bài luận?"), [guide], TODAY)[-1]["content"]
