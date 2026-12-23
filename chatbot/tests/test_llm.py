import json

import httpx
import pytest

from chatbot.config.settings import Settings
from chatbot.factory import make_chat_deps, make_chat_model, make_encoder
from chatbot.llm.client import LlmLimited, OpenAICompatibleChat, parse_stream_line
from chatbot.llm.mock import MockChat
from chatbot.llm.prompt import answer_messages
from chatbot.retrieval.encoder import MockEncoder
from chatbot.schemas.chat import ChatRequest, NumberedDoc
from tests.conftest import TODAY

pytestmark = pytest.mark.anyio


def doc(n: int, title: str = "Học bổng A") -> NumberedDoc:
    return NumberedDoc(id=f"d{n}", title=title, url="/x", kind="scholarship", text=f"nội dung {n}", n=n)


def test_prompt_wraps_sources_and_keeps_history():
    request = ChatRequest(
        message="Hạn nộp?",
        history=[
            {"role": "user", "content": "Chevening là gì?"},
            {"role": "assistant", "content": "Là học bổng"},
        ],
    )
    messages = answer_messages(request, [doc(1, 'A "<b>"'), doc(2)], TODAY)
    assert [m["role"] for m in messages] == ["system", "user", "assistant", "user"]
    assert '<source n="1" title="A &quot;&lt;b&gt;&quot;">\nnội dung 1\n</source>' in messages[-1]["content"]
    assert messages[-1]["content"].endswith("Câu hỏi: Hạn nộp?")


def test_prompt_without_docs_says_so():
    assert "(không có tài liệu)" in answer_messages(ChatRequest(message="x"), [], TODAY)[-1]["content"]


async def test_mock_chat_counts_sources():
    messages = answer_messages(ChatRequest(message="x"), [doc(1), doc(1), doc(2)], TODAY)
    text = "".join([token async for token in MockChat().stream(messages)])
    assert text == "Đây là câu trả lời mẫu dựa trên 3 đoạn tài liệu [1] [2]."


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ('data: {"choices":[{"delta":{"content":"Chào"}}]}', "Chào"),
        ('data: {"choices":[{"delta":{}}]}', None),
        ("data: [DONE]", None),
        (": keep-alive", None),
    ],
)
def test_parse_stream_line(line, expected):
    assert parse_stream_line(line) == expected


async def test_openai_compatible_chat_streams_tokens():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.update(url=str(request.url), auth=request.headers.get("authorization"))
        seen["body"] = json.loads(request.content)
        chunks = [{"choices": [{"delta": {"content": part}}]} for part in ("Xin ", "chào")]
        lines = [f"data: {json.dumps(chunk)}" for chunk in chunks] + ["data: [DONE]"]
        return httpx.Response(200, text="\n\n".join(lines))

    chat = OpenAICompatibleChat("http://llm/v1/", "qwen", "secret", transport=httpx.MockTransport(handler))
    tokens = [token async for token in chat.stream([{"role": "user", "content": "hi"}])]
    assert tokens == ["Xin ", "chào"]
    assert seen["url"] == "http://llm/v1/chat/completions"
    assert seen["auth"] == "Bearer secret"
    assert seen["body"]["stream"] is True
    assert seen["body"]["temperature"] <= 0.3


def test_factory_picks_by_mode():
    mock = Settings(mode="mock")
    assert isinstance(make_encoder(mock), MockEncoder)
    assert isinstance(make_chat_model(mock), MockChat)
    assert make_chat_deps(mock).model == "mock"
    live = Settings(mode="live", llm_model="qwen3:4b")
    assert isinstance(make_chat_model(live), OpenAICompatibleChat)
    with pytest.raises(RuntimeError, match="LLM_MODEL"):
        make_chat_model(Settings(mode="live", llm_model=""))


async def test_openai_compatible_chat_retries_rate_limit(monkeypatch):
    calls = {"n": 0}

    async def no_sleep(seconds):
        calls["slept"] = seconds

    monkeypatch.setattr("chatbot.llm.client.asyncio.sleep", no_sleep)

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        if calls["n"] == 1:
            return httpx.Response(429, headers={"retry-after": "3"})
        if json.loads(request.content)["stream"]:
            return httpx.Response(
                200, text='data: {"choices": [{"delta": {"content": "ok"}}]}\n\ndata: [DONE]'
            )
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"a": 1}'}}]})

    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(handler))
    assert [token async for token in chat.stream([{"role": "user", "content": "hi"}])] == ["ok"]
    assert calls == {"n": 2, "slept": 3.0}
    calls["n"] = 0
    assert await chat.complete_json([{"role": "user", "content": "hi"}], {"type": "object"}) == {"a": 1}

    def always_limited(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429)

    limited = OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(always_limited))
    with pytest.raises(LlmLimited):
        [token async for token in limited.stream([{"role": "user", "content": "hi"}])]


@pytest.mark.parametrize(
    ("retry_after", "slept", "calls"),
    [
        # Hết lượt trong ngày: báo ngay, không chờ
        ("864", [], 1),
        ("11", [], 1),
        # Hạn mức theo phút: chờ rồi gọi lại, nhưng tổng thời gian chờ không quá 10 s
        ("6", [6.0], 2),
        ("4", [4.0, 4.0], 3),
        ("0", [0.5, 0.5], 3),
    ],
)
async def test_rate_limit_waits_only_when_short(monkeypatch, retry_after, slept, calls):
    naps, hits = [], []

    async def nap(seconds):
        naps.append(seconds)

    def handler(request: httpx.Request) -> httpx.Response:
        hits.append(request)
        return httpx.Response(429, headers={"retry-after": retry_after})

    monkeypatch.setattr("chatbot.llm.client.asyncio.sleep", nap)
    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(handler))
    with pytest.raises(LlmLimited) as caught:
        await chat.complete_json([{"role": "user", "content": "hi"}], {"type": "object"})
    assert (naps, len(hits)) == (slept, calls)
    assert caught.value.retry_after == max(float(retry_after), 0.5)


async def test_llm_options_sent_only_when_set():
    from chatbot.factory import llm_options

    assert llm_options(Settings(mode="live")) == {}
    options = llm_options(Settings(mode="live", llm_reasoning_effort="low", llm_max_tokens=600))
    assert options == {"reasoning_effort": "low", "max_completion_tokens": 600}
    bodies = []

    def handler(request: httpx.Request) -> httpx.Response:
        bodies.append(json.loads(request.content))
        return httpx.Response(200, json={"choices": [{"message": {"content": "{}"}}]})

    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(handler), options=options)
    await chat.complete_json([{"role": "user", "content": "hi"}], {"type": "object"})
    assert bodies[0]["reasoning_effort"] == "low" and bodies[0]["max_completion_tokens"] == 600


@pytest.mark.parametrize(("model", "calls"), [("openai/gpt-oss-20b", 2), ("m", 1)])
async def test_model_that_only_thinks_is_asked_again_with_less_thinking(model, calls):
    """gpt-oss dùng hết ngân sách token cho phần suy nghĩ thì câu trả lời trống (câu dev v003)."""
    bodies = []

    def handler(request: httpx.Request) -> httpx.Response:
        bodies.append(json.loads(request.content))
        delta = {"content": "Chào"} if len(bodies) > 1 else {"reasoning": "..."}
        return httpx.Response(200, text=f"data: {json.dumps({'choices': [{'delta': delta}]})}\n\n")

    chat = OpenAICompatibleChat("http://llm/v1", model, transport=httpx.MockTransport(handler))
    tokens = [token async for token in chat.stream([{"role": "user", "content": "hi"}])]
    assert len(bodies) == calls and "reasoning_effort" not in bodies[0]
    if calls == 2:
        assert tokens == ["Chào"] and bodies[1]["reasoning_effort"] == "low"
