import pytest

from chatbot.llm.answer import make_complete
from chatbot.llm.answer_language import asks_in_vietnamese, is_vietnamese
from chatbot.nodes.generate import number_docs
from chatbot.schemas.chat import ChatRequest, DeadlineEntry, Doc, ScholarshipFacts
from tests.conftest import TODAY

FACTS = "Học bổng: Vela\nHạn nộp: 15/02/2027"
FRENCH = "La date limite de candidature pour cette bourse est le 15/02/2027 [1].\nBonne chance !"
VIETNAMESE = "Học bổng Vela có hạn nộp 15/02/2027 [1]."


@pytest.mark.parametrize(
    ("question", "expected"),
    [
        ("Học bổng Vela hạn khi nào?", True),
        ("hoc bong Vela co the nop den khi nao", True),
        ("Vela?", True),
        ("What is the deadline of Vela?", False),
        ("Compare Vela and Alba scholarships", False),
    ],
)
def test_question_language(question, expected):
    assert asks_in_vietnamese(question) is expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        (FRENCH, False),
        ("The application deadline for this scholarship is 15 February 2027, as stated on the page.", False),
        (VIETNAMESE, True),
        # Dòng đầu chỉ có tên học bổng và link thì chưa kết luận
        ("- **Vela Joint Master in Materials**: https://vela.edu/apply [1]", None),
        ("Vela Research Fellowship 2027:", None),
        ("Vela Research Fellowship 2027:\n- dành cho nghiên cứu sinh", True),
    ],
)
def test_language_is_read_from_the_first_lines(text, expected):
    assert is_vietnamese(text) is expected


def test_short_answer_is_not_called_foreign():
    assert is_vietnamese("**Vela**: 15/02/2027 [1]", is_whole=True)
    assert not is_vietnamese("La date limite est le 15/02/2027.", is_whole=True)
    # Tên học bổng dài không in đậm cũng không tính là tiếng nước ngoài
    title = "Vela Joint European Master Programme in Advanced Materials Science and Engineering"
    named = [Doc(id="v", title=title, url="/v", kind="scholarship", text="")]
    assert is_vietnamese(f"{title}: 15/02/2027", named) is None


@pytest.mark.anyio
async def test_answer_in_another_language_is_rewritten_from_the_facts_alone():
    asked = []

    class Chat:
        name = "scripted"

        async def stream(self, messages):
            asked.append(messages[-1]["content"])
            yield FRENCH if len(asked) == 1 else VIETNAMESE

    facts = ScholarshipFacts(state="open", deadlines=[DeadlineEntry(date="2027-02-15")])
    prose = "Tóm tắt: câu lạ mà bộ lọc không nhận ra."
    doc = Doc(id="v", title="Vela", url="/v", kind="scholarship", text=f"{FACTS}\n{prose}", scholarshipId="v")
    docs = number_docs([doc.model_copy(update={"facts": facts})])
    request = ChatRequest(message="Học bổng Vela là gì?")
    tokens = [token async for token in make_complete(Chat(), today=lambda: TODAY)(request, docs)]
    assert "".join(tokens) == VIETNAMESE
    assert len(asked) == 2 and prose in asked[0] and prose not in asked[1] and FACTS in asked[1]
