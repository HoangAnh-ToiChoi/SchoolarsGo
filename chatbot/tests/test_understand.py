import json
from datetime import date

import httpx
import pytest

from chatbot.graph.mock import understand as keyword_understand
from chatbot.llm.client import LlmLimited, OpenAICompatibleChat
from chatbot.llm.understand import make_understand, to_understanding
from chatbot.llm.understand_prompt import UNDERSTAND_SCHEMA, understand_messages
from chatbot.schemas.chat import ChatRequest, SourceRef, Turn

pytestmark = pytest.mark.anyio
GOOD = {
    "rewrittenVi": "Hạn nộp học bổng Chevening là ngày nào?",
    "queryEn": "Chevening deadline",
    "intent": "sql",
    "filters": {"scholarshipId": "s-1", "country": "United Kingdom", "degree": "Master",
                "deadlineAfter": "2027-01-01", "maxIelts": None, "maxGpa": None},
}  # fmt: skip


class ScriptedChat:
    """LLM giả: mỗi lần gọi lấy một phần tử; Exception thì ném ra."""

    def __init__(self, *replies) -> None:
        self.replies = list(replies)
        self.calls = 0

    async def complete_json(self, messages, schema):
        self.calls += 1
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply


def understand_with(chat):
    return make_understand(chat, fallback=keyword_understand, today=lambda: date(2026, 12, 21))


async def test_valid_json_becomes_typed_understanding():
    chat = ScriptedChat(GOOD)
    result = await understand_with(chat)(ChatRequest(message="hạn nộp?", scholarshipId="s-1"))
    assert result.intent == "sql"
    assert result.filters.deadlineAfter == date(2027, 1, 1)
    assert result.filters.scholarshipId == "s-1"
    assert chat.calls == 1


async def test_invented_scholarship_id_is_dropped():
    result = await understand_with(ScriptedChat(GOOD))(ChatRequest(message="hạn nộp?"))
    assert result.filters.scholarshipId is None


async def test_broken_json_retries_once_then_succeeds():
    chat = ScriptedChat(ValueError("JSON hỏng"), GOOD)
    result = await understand_with(chat)(ChatRequest(message="hạn nộp?"))
    assert (result.intent, chat.calls) == ("sql", 2)


async def test_missing_field_twice_falls_back_to_keywords():
    missing = {key: value for key, value in GOOD.items() if key != "intent"}
    chat = ScriptedChat(missing, {**GOOD, "intent": "khác"})
    result = await understand_with(chat)(ChatRequest(message="điều kiện học bổng thế nào"))
    assert (result.intent, chat.calls) == ("rag", 2)
    assert result.rewrittenVi == "điều kiện học bổng thế nào"


async def test_network_error_falls_back_without_retry():
    chat = ScriptedChat(httpx.ConnectError("tắt"), GOOD)
    result = await understand_with(chat)(ChatRequest(message="xin chào"))
    assert (result.intent, chat.calls) == ("greeting", 1)


async def test_blank_rewrite_uses_original_message():
    chat = ScriptedChat({**GOOD, "rewrittenVi": " ", "queryEn": ""})
    result = await understand_with(chat)(ChatRequest(message="hạn nộp?"))
    assert (result.rewrittenVi, result.queryEn) == ("hạn nộp?", "hạn nộp?")


def test_prompt_has_last_six_turns_profile_and_default_scholarship():
    history = [{"role": "user" if i % 2 == 0 else "assistant", "content": f"tin {i}"} for i in range(12)]
    request = ChatRequest(
        message="còn hạn nộp thì sao?",
        scholarshipId="s-9",
        history=history,
        profile={"gpa": 3.4, "target_country": "Japan", "certificates": [{"type": "ielts", "score": 6.5}]},
    )
    system, user = understand_messages(request, date(2026, 12, 21))
    assert system["role"] == "system" and "JSON" in system["content"]
    content = user["content"]
    assert "Hôm nay: 2026-12-21" in content and "Học bổng đang xem: s-9" in content
    assert '"target_country": "Japan"' in content and "ielts 6.5" in content
    assert "Người dùng: tin 0" in content and "Trợ lý: tin 11" in content
    assert content.endswith("Câu hỏi mới: còn hạn nộp thì sao?")


@pytest.mark.parametrize(
    ("mode", "expected"),
    [("json_schema", "json_schema"), ("json_object", "json_object")],
)
async def test_complete_json_sends_non_stream_request(mode, expected):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.update(json.loads(request.content))
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(GOOD)}}]})

    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(handler), json_mode=mode)
    assert await chat.complete_json([{"role": "user", "content": "x"}], UNDERSTAND_SCHEMA) == GOOD
    assert seen["stream"] is False and seen["temperature"] <= 0.3
    assert seen["response_format"]["type"] == expected
    if mode == "json_schema":
        assert seen["response_format"]["json_schema"]["strict"] is True


async def test_complete_json_rejects_non_json():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"choices": [{"message": {"content": "không phải JSON"}}]})

    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(handler))
    with pytest.raises(ValueError):
        await chat.complete_json([{"role": "user", "content": "x"}], UNDERSTAND_SCHEMA)


async def test_follow_up_may_use_scholarship_cited_in_history():
    history = [
        Turn(role="user", content="học bổng ở Anh"),
        Turn(
            role="assistant",
            content="Có Chevening [1]",
            sources=[SourceRef(title="Chevening", scholarshipId="s-1")],
        ),
    ]
    request = ChatRequest(message="cái đó cần IELTS bao nhiêu?", history=history)
    result = await understand_with(ScriptedChat(GOOD))(request)
    assert result.filters.scholarshipId == "s-1"
    prompt = understand_messages(request, date(2026, 12, 21))[1]["content"]
    assert "Nguồn trợ lý đã dùng: Chevening (id s-1)" in prompt


async def test_llm_limit_is_raised_not_guessed():
    chat = ScriptedChat(LlmLimited(864), GOOD)
    with pytest.raises(LlmLimited):
        await understand_with(chat)(ChatRequest(message="học bổng Kyoto kéo dài mấy tuần"))
    assert chat.calls == 1


@pytest.mark.parametrize("error", [httpx.ConnectError("tắt"), ValueError("JSON hỏng")])
async def test_llm_failure_never_becomes_out_of_scope(error):
    # Câu này bản từ khóa xếp là ngoài phạm vi vì không có chữ nào trong danh sách
    message = "Kyoto Amgen Scholars kéo dài mấy tuần"
    assert (await keyword_understand(ChatRequest(message=message))).intent == "outOfScope"
    result = await understand_with(ScriptedChat(error, error))(ChatRequest(message=message))
    assert (result.intent, result.rewrittenVi) == ("rag", message)


def follow_up(vi: str, en: str, said: str = "Có Loremia Merit Award, hạn nộp 17/02/2027.") -> str:
    history = [Turn(role="user", content="học bổng về dệt may"), Turn(role="assistant", content=said)]
    request = ChatRequest(message="nhập học năm nào vậy", history=history)
    return to_understanding({**GOOD, "rewrittenVi": vi, "queryEn": en}, request).rewrittenVi


@pytest.mark.parametrize(
    "english, name",
    [
        ("Loremia Merit Award intake year", "Loremia Merit Award"),
        ("When does ZORBEX start?", "ZORBEX"),
        ("intake year of the Vela University for Textiles Award", "Vela University for Textiles Award"),
    ],
)
async def test_name_kept_only_in_english_is_added_back(english, name):
    said = f"Có {name}, hạn nộp 17/02/2027."
    assert follow_up("Kỳ nhập học là năm nào?", english, said) == f"Kỳ nhập học là năm nào? ({name})"


@pytest.mark.parametrize(
    "vi, en",
    [
        # Câu tiếng Việt đã có tên
        ("Loremia Merit Award nhập học năm nào?", "Loremia Merit Award intake year"),
        # Chuyển sang học bổng khác, tên chưa từng được nhắc
        ("Học bổng kia thì sao?", "Vela Merit Award deadline"),
        # Chữ viết hoa ở đầu câu và tên nước không phải tên học bổng
        ("Học ở nước nào?", "Where is it?"),
        ("Học ở Đức được không?", "Can I study in Germany?"),
        # Tìm học bổng khác thì không gắn tên cũ vào
        ("Có học bổng nào khác về dệt may không?", "other textile scholarships besides Loremia Merit Award"),
    ],
)
async def test_nothing_is_added_when_the_name_is_not_lost(vi, en):
    assert follow_up(vi, en) == vi


async def test_first_question_keeps_the_rewrite():
    data = {**GOOD, "rewrittenVi": "Hạn nộp là khi nào?", "queryEn": "Loremia Merit Award deadline"}
    assert to_understanding(data, ChatRequest(message="hạn nộp?")).rewrittenVi == "Hạn nộp là khi nào?"


@pytest.mark.parametrize(
    ("message", "after", "expected"),
    [
        ("hoc bong nao co han nop sau thang 3/2027", "2027-04-01", "2027-03-01"),
        ("Học bổng nào có hạn nộp sau tháng 3/2027?", "2027-03-31", "2027-03-01"),
        ("Học bổng có hạn sau tháng 12 năm 2026", "2027-01-01", "2026-12-01"),
        ("Học bổng có hạn sau tháng 3", "2027-04-01", "2027-03-01"),
        # Model đã tính từ đầu tháng, câu hỏi có ngày cụ thể, hoặc mốc không phải tháng được nhắc: giữ nguyên
        ("Học bổng nào có hạn nộp sau tháng 3/2027?", "2027-03-01", "2027-03-01"),
        ("Học bổng nào có hạn nộp sau ngày 15/3/2027?", "2027-03-15", "2027-03-15"),
        ("Học bổng nào có hạn nộp sau tháng 3/2028?", "2027-04-01", "2027-04-01"),
        ("Học bổng nào có hạn nộp từ tháng 4/2027?", "2027-04-01", "2027-04-01"),
    ],
)
def test_after_a_month_counts_from_its_first_day(message, after, expected):
    filters = {**GOOD["filters"], "scholarshipId": None, "deadlineAfter": after}
    data = {**GOOD, "rewrittenVi": message, "filters": filters}
    understood = to_understanding(data, ChatRequest(message=message))
    assert understood.filters.deadlineAfter == date.fromisoformat(expected)


def test_month_reading_also_works_on_the_rewritten_follow_up():
    history = [Turn(role="user", content="học bổng ở Đức"), Turn(role="assistant", content="Có 3 học bổng.")]
    filters = {**GOOD["filters"], "scholarshipId": None, "deadlineAfter": "2027-04-01"}
    data = {**GOOD, "rewrittenVi": "Học bổng ở Đức có hạn nộp sau tháng 3/2027", "filters": filters}
    understood = to_understanding(data, ChatRequest(message="còn sau tháng 3 thì sao", history=history))
    assert understood.filters.deadlineAfter == date(2027, 3, 1)
