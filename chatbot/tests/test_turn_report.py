"""Sự kiện `metrics` của một lượt live: số nào cũng là số đo của chính lượt đó, chưa đo được thì để trống.

Mẫu của hợp đồng: contracts/chat/turnMetrics.json. Dòng turn_metrics (telemetry/store.py) không được đổi theo.
"""

import asyncio
import dataclasses
import json

import httpx
import pytest

from chatbot.api.app import create_app
from chatbot.config.settings import Settings
from chatbot.graph import mock
from chatbot.graph.live import with_metrics
from chatbot.graph.mock import MOCK_DEPS
from chatbot.llm.answer import make_complete
from chatbot.llm.client import OpenAICompatibleChat
from chatbot.llm.ollama import OllamaChat
from chatbot.llm.understand import make_understand
from chatbot.schemas.chat import DeadlineEntry, Doc, ListTotals, ScholarshipFacts
from chatbot.telemetry.metrics import TurnMetrics, record_usage, start_turn
from chatbot.telemetry.pricing import PRICE_DATE, PRICES
from chatbot.telemetry.store import turn_params
from chatbot.telemetry.turn_report import turn_report
from tests.conftest import KEY, NOW, TODAY
from tests.test_api import SSE_BLOCK, contract_text, post_chat

pytestmark = pytest.mark.anyio
MODEL = "openai/gpt-oss-120b"
UNDERSTANDING = {
    "rewrittenVi": "Điều kiện và hạn nộp học bổng Chevening?",
    "queryEn": "Chevening eligibility and deadline",
    "intent": "hybrid",
    "filters": {},
}
UNDERSTAND_USAGE = {"prompt_tokens": 900, "completion_tokens": 60}
STREAM_USAGE = {"prompt_tokens": 2000, "completion_tokens": 150}
MESSAGES = [{"role": "user", "content": "hi"}]


def understood(usage: dict | None = UNDERSTAND_USAGE, content: str | None = None) -> httpx.Response:
    payload = {"choices": [{"message": {"content": content or json.dumps(UNDERSTANDING)}}]}
    return httpx.Response(200, json=payload | ({"usage": usage} if usage else {}))


def fake_llm(stream_usage=STREAM_USAGE, json_replies=(), calls: list | None = None) -> httpx.MockTransport:
    """LLM giả kiểu OpenAI: lần gọi JSON (understand) trả lần lượt json_replies rồi understood(); lần gọi
    stream viết "Xin chào [1]." kèm chunk usage (stream_usage None = server không gửi usage)."""
    replies = iter(json_replies)

    async def answer(usage: dict | None):
        for part in ["Xin ", "chào ", "[1]."]:
            yield f"data: {json.dumps({'choices': [{'delta': {'content': part}}]})}\n\n".encode()
        if usage:
            yield f"data: {json.dumps({'choices': [], 'usage': usage})}\n\n".encode()
        yield b"data: [DONE]\n\n"

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        if calls is not None:
            calls.append("stream" if body["stream"] else "json")
        if not body["stream"]:
            reply = next(replies, None)
            return understood() if reply is None else reply
        usage = stream_usage(body) if callable(stream_usage) else stream_usage
        return httpx.Response(200, content=answer(usage))

    return httpx.MockTransport(handler)


def llm_steps(transport: httpx.MockTransport) -> dict:
    """Hai bước gọi model của bản live (understand, complete), gọi vào LLM giả. Ngày cố định như mọi test."""
    chat = OpenAICompatibleChat("http://llm/v1", MODEL, transport=transport)
    understand = make_understand(chat, fallback=mock.understand, today=lambda: TODAY)
    return {"understand": understand, "complete": make_complete(chat, today=lambda: TODAY)}


def live_app(recorded: list | None = None, settings: Settings | None = None, **steps):
    """App như bản live: các bước mock bọc with_metrics, `steps` thay bước mock bằng bước cần thử."""

    async def record_turn(request, metrics):
        if recorded is not None:
            recorded.append((request, metrics))

    deps = with_metrics(dataclasses.replace(MOCK_DEPS, record_turn=record_turn, **steps))
    return create_app(settings or Settings(key=KEY), deps=deps, clock=lambda: NOW)


def report_of(response: httpx.Response) -> dict:
    (report,) = [json.loads(data) for name, data in SSE_BLOCK.findall(response.text) if name == "metrics"]
    return report


async def ask(app, message: str, conversation_id: str | None = None) -> dict:
    body = json.dumps({"conversationId": conversation_id, "message": message})
    return report_of(await post_chat(app, body.encode()))


async def test_hybrid_turn_reports_what_this_turn_measured_with_the_running_settings():
    recorded: list = []
    settings = Settings(key=KEY, rerank="bge", data_version="v2")
    app = live_app(recorded, settings, model=MODEL, **llm_steps(fake_llm()))
    report = report_of(await post_chat(app, contract_text("chatRequest.json").encode()))
    sample = json.loads(contract_text("turnMetrics.json"))
    ((request, metrics),) = recorded
    # Mẫu của hợp đồng là một lượt lai đủ bước: lượt này phải ra đúng các khóa đó, kể cả khóa lồng bên trong
    assert set(report) == set(sample)
    assert set(report["latencyMs"]) == set(sample["latencyMs"])
    assert set(report["found"]) == set(sample["found"])
    # Bước mock trả 1 dòng SQL, 2 đoạn RAG; hai nhánh gộp lại còn 3 đoạn đưa cho bước viết câu trả lời
    assert report["found"] == {"sql": 1, "rag": 2, "rerank": 2, "context": 3}
    # Token là tổng usage của cả hai lần gọi model (understand + viết câu trả lời)
    assert (report["tokensIn"], report["tokensOut"]) == (2900, 210)
    price_in, price_out = PRICES[MODEL]
    assert report["costUsd"] == pytest.approx((2900 * price_in + 210 * price_out) / 1_000_000)
    assert report["priceDate"] == PRICE_DATE
    assert (report["answerBy"], report["model"]) == ("llm", MODEL)
    assert (report["rerank"], report["dataVersion"]) == ("bge", "v2")
    # Cùng một lần đo với dòng turn_metrics: chỉ total được chốt lại sau khi stream xong
    stages = {name: ms for name, ms in report["latencyMs"].items() if name not in ("queue", "total")}
    assert stages == {name: ms for name, ms in metrics.latency_ms.items() if name != "total"}
    assert report["latencyMs"]["total"] <= metrics.latency_ms["total"]
    assert report["latencyMs"]["queue"] == metrics.queue_ms
    # Thời gian chờ hàng đợi chỉ đi trong sự kiện: dòng ghi xuống DB giữ nguyên các khóa cũ
    stored = turn_params(request, metrics, MODEL, "baseline")[3].obj
    assert set(stored) == set(sample["latencyMs"]) - {"queue"}


async def test_latency_numbers_are_durations_measured_in_this_turn():
    async def slow_understand(request):
        await asyncio.sleep(0.03)
        return await mock.understand(request)

    app = live_app(understand=slow_understand)
    latency = report_of(await post_chat(app, contract_text("chatRequest.json").encode()))["latencyMs"]
    assert 28 <= latency["understand"] < 2000
    # firstToken và total tính từ lúc nhận lượt nên gồm cả bước understand chậm ở trên
    assert latency["understand"] <= latency["firstToken"] <= latency["total"] < 5000
    assert latency["generate"] <= latency["total"]
    assert 0 <= latency["queue"] <= latency["firstToken"]


async def test_answer_stream_without_usage_leaves_tokens_empty_even_when_understand_reported():
    recorded: list = []
    app = live_app(recorded, model=MODEL, **llm_steps(fake_llm(stream_usage=None)))
    report = report_of(await post_chat(app, contract_text("chatRequest.json").encode()))
    # Chỉ biết token của bước understand: hiện số đó thì thành "token của lượt" dù thiếu phần lớn nhất
    empty = (report["tokensIn"], report["tokensOut"], report["costUsd"], report["priceDate"])
    assert empty == (None, None, None, None)
    # Dòng turn_metrics giữ nguyên cách ghi cũ: phần đã biết vẫn được cộng
    ((_, metrics),) = recorded
    assert (metrics.tokens_in, metrics.tokens_out) == (900, 60)
    assert (metrics.usage_reported, metrics.usage_missing) == (True, True)


async def test_no_usage_from_any_call_leaves_tokens_empty_not_zero():
    recorded: list = []
    app = live_app(recorded, complete=llm_steps(fake_llm(stream_usage=None))["complete"])
    report = report_of(await post_chat(app, contract_text("chatRequest.json").encode()))
    assert (report["tokensIn"], report["tokensOut"], report["costUsd"]) == (None, None, None)
    ((_, metrics),) = recorded
    assert (metrics.tokens_in, metrics.tokens_out, metrics.usage_reported) == (0, 0, False)


@pytest.mark.parametrize(
    ("first_reply", "tokens"),
    [
        # Lần gọi understand hỏng sau khi đã gửi: không biết model đã chạy chưa, tốn bao nhiêu token
        (lambda: httpx.Response(500), (None, None)),
        (lambda: understood(usage=None), (None, None)),
        # JSON hỏng nhưng API có trả usage: lần gọi lại cũng được cộng, tổng vẫn đủ
        (lambda: understood(content="không phải JSON"), (900 + 900 + 2000, 60 + 60 + 150)),
    ],
)
async def test_tokens_count_every_model_call_of_the_turn_or_stay_empty(first_reply, tokens):
    app = live_app(model=MODEL, **llm_steps(fake_llm(json_replies=[first_reply()])))
    report = report_of(await post_chat(app, contract_text("chatRequest.json").encode()))
    assert (report["tokensIn"], report["tokensOut"]) == tokens
    assert (report["costUsd"] is None, report["priceDate"] is None) == (tokens[0] is None,) * 2


def list_doc(name: str, state: str) -> Doc:
    days = [DeadlineEntry(date="2027-01-15", kind="scholarship")] if state == "open" else []
    return Doc(
        id=name,
        title=name,
        url=f"/{name}",
        kind="scholarship",
        text=f"Học bổng: {name}\nQuốc gia: Sweden",
        scholarshipId=name,
        facts=ScholarshipFacts(state=state, deadlines=days),
        totals=ListTotals(open=2, asked="ở Thụy Điển"),
    )


async def test_list_answer_written_by_code_says_so_and_calls_no_model_to_write():
    calls: list = []

    async def search_sql(understanding):
        return [list_doc("Alba Award", "open"), list_doc("Vela Award", "unknown")]

    app = live_app(model=MODEL, search_sql=search_sql, **llm_steps(fake_llm(calls=calls)))
    report = await ask(app, "Có học bổng nào ở Thụy Điển không?")
    assert calls == ["json"]
    assert report["answerBy"] == "code"
    # Lần gọi model duy nhất của lượt (understand) có trả usage nên tổng vẫn đủ
    assert (report["tokensIn"], report["tokensOut"]) == (900, 60)
    assert report["found"]["sql"] == report["found"]["context"] == 2
    assert "generate" in report["latencyMs"]


async def test_greeting_turn_is_canned_and_has_no_retrieval_or_generate_numbers():
    report = await ask(live_app(), "xin chào")
    assert report["answerBy"] == "canned"
    assert set(report["latencyMs"]) == {"queue", "understand", "firstToken", "total"}
    assert report["found"] == {}
    # Không có lần gọi model nào: để trống, không ghi 0 token
    assert (report["tokensIn"], report["tokensOut"], report["costUsd"]) == (None, None, None)


async def test_sql_only_turn_reports_only_the_steps_that_ran():
    # Bước understand mock xếp câu này vào nhánh sql; có dòng SQL nên không đi tiếp sang RAG
    app = live_app(complete=llm_steps(fake_llm())["complete"])
    report = await ask(app, "hạn nộp học bổng Chevening")
    assert set(report["latencyMs"]) == {"queue", "understand", "sql", "generate", "firstToken", "total"}
    assert report["found"] == {"sql": 1, "context": 1}
    assert report["answerBy"] == "llm"


async def test_two_turns_keep_their_own_numbers_and_the_waiting_one_reports_its_queue_time():
    recorded: list = []

    async def search_rag(request, understanding):
        await asyncio.sleep(0.1)
        docs = [mock.CHEVENING_ELIGIBILITY, mock.IELTS_HANDBOOK]
        return docs[:1] if request.conversationId == "one" else docs

    def usage_of(body: dict) -> dict:
        return {"prompt_tokens": len(body["messages"][-1]["content"]), "completion_tokens": 7}

    steps = llm_steps(fake_llm(stream_usage=usage_of))
    app = live_app(recorded, complete=steps["complete"], search_rag=search_rag)
    reports = await asyncio.gather(
        ask(app, "điều kiện học bổng Chevening", "one"),
        ask(app, "điều kiện học bổng Chevening là gì vậy bạn", "two"),
    )
    by_id = {request.conversationId: metrics for request, metrics in recorded}
    for name, report in zip(("one", "two"), reports, strict=True):
        assert report["found"]["rag"] == by_id[name].found["rag"] == (1 if name == "one" else 2)
        assert (report["tokensIn"], report["tokensOut"]) == (by_id[name].tokens_in, 7)
        assert report["latencyMs"]["queue"] == by_id[name].queue_ms
    assert reports[0]["tokensIn"] != reports[1]["tokensIn"]
    # Hàng đợi cho một lượt chạy một lúc: lượt tới sau chờ ít nhất bằng bước rag (100 ms) của lượt trước
    waiting, running = sorted((report["latencyMs"] for report in reports), key=lambda ms: -ms["queue"])
    assert waiting["queue"] >= 90 > running["queue"]
    assert waiting["queue"] <= waiting["firstToken"] <= waiting["total"]


def test_turn_report_prices_known_models_from_the_single_price_table():
    metrics = TurnMetrics(tokens_in=1_000_000, tokens_out=1_000_000, usage_reported=True)
    report = turn_report(metrics, MODEL, "bge", "v2")
    assert report["costUsd"] == pytest.approx(sum(PRICES[MODEL]))
    assert (report["priceDate"], report["answerBy"]) == (PRICE_DATE, None)
    assert (report["model"], report["rerank"], report["dataVersion"]) == (MODEL, "bge", "v2")
    # Chưa tới lượt chạy thì chưa có thời gian chờ: không tự điền 0
    assert "queue" not in report["latencyMs"]


def test_turn_report_has_no_price_date_without_a_cost():
    metrics = TurnMetrics(tokens_in=10, tokens_out=5, usage_reported=True)
    # Model không có trong bảng giá (vd. Ollama trên máy): để trống, không coi là miễn phí
    unpriced = turn_report(metrics, "mock", "none", "")
    assert (unpriced["tokensIn"], unpriced["costUsd"], unpriced["priceDate"]) == (10, None, None)
    metrics.usage_missing = True
    partial = turn_report(metrics, MODEL, "none", "")
    assert (partial["tokensIn"], partial["costUsd"], partial["priceDate"]) == (None, None, None)


def test_usage_without_both_counts_makes_the_turn_total_incomplete():
    metrics = start_turn()
    record_usage({"prompt_tokens": 12, "completion_tokens": 3})
    assert metrics.has_all_usage
    record_usage({"prompt_tokens": 5})
    assert (metrics.tokens_in, metrics.tokens_out, metrics.has_all_usage) == (17, 3, False)


async def test_openai_client_marks_a_finished_call_without_usage():
    transport = fake_llm(json_replies=[understood(usage=None)])
    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=transport)
    metrics = start_turn()
    assert "".join([token async for token in chat.stream(MESSAGES)]) == "Xin chào [1]."
    assert (metrics.tokens_in, metrics.tokens_out, metrics.has_all_usage) == (2000, 150, True)
    await chat.complete_json(MESSAGES, {})
    assert (metrics.tokens_in, metrics.usage_missing) == (2000, True)


async def test_openai_client_marks_a_call_that_fails_after_it_was_sent():
    def timed_out(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("quá giờ", request=request)

    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(timed_out))
    metrics = start_turn()
    with pytest.raises(httpx.ReadTimeout):
        await chat.complete_json(MESSAGES, {})
    assert metrics.usage_missing


async def test_native_ollama_client_never_feeds_turn_tokens_so_marks_them_unmeasured():
    lines = [{"message": {"content": "Xin chào"}, "done": False}, {"done": True, "prompt_eval_count": 9}]
    text = "".join(json.dumps(line) + "\n" for line in lines)
    transport = httpx.MockTransport(lambda _: httpx.Response(200, text=text))
    metrics = start_turn()
    chat = OllamaChat("http://ollama/v1", "m", transport=transport)
    assert [token async for token in chat.stream(MESSAGES)] == ["Xin chào"]
    assert (metrics.tokens_in, metrics.usage_reported, metrics.usage_missing) == (0, False, True)
