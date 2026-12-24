import dataclasses
import hashlib
import json

import httpx
import pytest

from chatbot.graph.live import with_metrics
from chatbot.graph.mock import MOCK_DEPS
from chatbot.llm.answer import make_complete
from chatbot.llm.client import OpenAICompatibleChat
from chatbot.schemas.chat import ChatRequest
from chatbot.telemetry.metrics import TurnMetrics, start_turn
from chatbot.telemetry.pricing import PRICES
from chatbot.telemetry.store import conversation_hash, make_record_turn
from chatbot.telemetry.turn_report import turn_report
from tests.conftest import make_app
from tests.test_api import SSE_BLOCK, contract_text, post_chat

pytestmark = pytest.mark.anyio
NODES = {"understand", "sql", "rag", "rerank", "generate", "firstToken", "total"}


def llm_transport(fail_after: int | None = None, with_usage: bool = True) -> httpx.MockTransport:
    """LLM giả kiểu OpenAI: stream 'Xin chào [1].' rồi chunk usage; fail_after: ngắt sau n chữ."""

    async def stream():
        for index, part in enumerate(["Xin ", "chào ", "[1]."]):
            if fail_after is not None and index == fail_after:
                raise httpx.ReadError("Groq ngắt")
            yield f"data: {json.dumps({'choices': [{'delta': {'content': part}}]})}\n\n".encode()
        usage = {"choices": [], "usage": {"prompt_tokens": 120, "completion_tokens": 3}}
        last = f"data: {json.dumps(usage)}\n\n" if with_usage else ""
        yield f"{last}data: [DONE]\n\n".encode()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=stream())

    return httpx.MockTransport(handler)


def live_like_app(recorded: list, fail_after: int | None = None, with_usage: bool = True):
    transport = llm_transport(fail_after, with_usage)
    chat = OpenAICompatibleChat("http://llm/v1", "llama-test", transport=transport)

    async def record_turn(request, metrics):
        recorded.append((request, metrics))

    deps = with_metrics(dataclasses.replace(MOCK_DEPS, complete=make_complete(chat), record_turn=record_turn))
    return make_app(**{field.name: getattr(deps, field.name) for field in dataclasses.fields(deps)})


def events_of(text: str) -> list[str]:
    return [name for name, _ in SSE_BLOCK.findall(text)]


async def test_live_like_chat_keeps_event_order_and_records_metrics():
    recorded: list = []
    body = contract_text("chatRequest.json").encode()
    response = await post_chat(live_like_app(recorded), body)
    expected = [name for name in events_of(contract_text("sse.ai.txt")) if name != "token"]
    # Bản live thêm đúng một sự kiện metrics ngay trước done
    expected.insert(-1, "metrics")
    assert [name for name in events_of(response.text) if name != "token"] == expected
    assert "Xin " in response.text
    ((request, metrics),) = recorded
    assert request.conversationId == "c0a8f5e2-1111-4c4c-9a9a-000000000001"
    assert metrics.intent == "hybrid"
    assert NODES <= set(metrics.latency_ms)
    assert (metrics.tokens_in, metrics.tokens_out, metrics.tool_calls) == (120, 3, 2)


async def test_metrics_event_reports_this_turn_and_matches_contract_keys():
    recorded: list = []
    body = contract_text("chatRequest.json").encode()
    response = await post_chat(live_like_app(recorded), body)
    (report,) = [json.loads(data) for name, data in SSE_BLOCK.findall(response.text) if name == "metrics"]
    sample = json.loads(contract_text("turnMetrics.json"))
    ((_, metrics),) = recorded
    assert set(report) == set(sample)
    assert NODES <= set(report["latencyMs"])
    # Cùng một lần đo với dòng turn_metrics: chỉ total được chốt lại sau khi stream xong
    stages = {name: ms for name, ms in report["latencyMs"].items() if name != "total"}
    assert stages == {name: ms for name, ms in metrics.latency_ms.items() if name != "total"}
    assert report["latencyMs"]["total"] <= metrics.latency_ms["total"]
    assert (report["tokensIn"], report["tokensOut"]) == (120, 3)
    assert report["found"] == metrics.found and set(report["found"]) == {"sql", "rag", "rerank"}
    assert report["sources"] == metrics.sources > 0
    # Model không có trong bảng giá: để trống, không coi là miễn phí
    assert (report["model"], report["costUsd"]) == ("mock", None)
    assert (report["rerank"], report["dataVersion"]) == ("none", "")


async def test_metrics_event_leaves_tokens_empty_when_api_reports_no_usage():
    recorded: list = []
    body = contract_text("chatRequest.json").encode()
    response = await post_chat(live_like_app(recorded, with_usage=False), body)
    (report,) = [json.loads(data) for name, data in SSE_BLOCK.findall(response.text) if name == "metrics"]
    assert (report["tokensIn"], report["tokensOut"], report["costUsd"]) == (None, None, None)
    # Dòng turn_metrics giữ nguyên cách ghi cũ (0), chỉ sự kiện cho trang chat mới phân biệt "chưa đo"
    ((_, metrics),) = recorded
    assert (metrics.tokens_in, metrics.tokens_out, metrics.usage_reported) == (0, 0, False)


def test_turn_report_prices_known_models_from_the_single_price_table():
    metrics = TurnMetrics(tokens_in=1_000_000, tokens_out=1_000_000, usage_reported=True)
    report = turn_report(metrics, "openai/gpt-oss-120b", "bge", "v2")
    assert report["costUsd"] == pytest.approx(sum(PRICES["openai/gpt-oss-120b"]))
    assert (report["model"], report["rerank"], report["dataVersion"]) == ("openai/gpt-oss-120b", "bge", "v2")


async def test_llm_error_mid_stream_becomes_error_event():
    recorded: list = []
    body = contract_text("chatRequest.json").encode()
    response = await post_chat(live_like_app(recorded, fail_after=2), body)
    error_block = contract_text("sse.error.txt").split("\n\n")[-2] + "\n\n"
    assert response.text.endswith(error_block)
    # Dòng dở không được gửi: Express chưa thấy chữ nào nên chuyển hẳn chế độ cơ bản
    assert "event: token" not in response.text and "event: done" not in response.text
    ((_, metrics),) = recorded
    assert metrics.intent is None and "total" in metrics.latency_ms
    assert metrics.error_code == "ReadError"


async def test_mock_app_still_matches_contract_and_records_nothing():
    body = contract_text("chatRequest.json").encode()
    assert MOCK_DEPS.record_turn is None
    assert (await post_chat(make_app(), body)).text == contract_text("sse.ai.txt")


def test_conversation_hash_is_sha256():
    assert conversation_hash("c-1") == hashlib.sha256(b"c-1").hexdigest()
    assert conversation_hash(None) is None


async def test_record_turn_swallows_database_errors(caplog):
    def broken_connect():
        raise OSError("Postgres tắt")

    await make_record_turn(broken_connect, "m", "baseline")(ChatRequest(message="x"), TurnMetrics())
    assert "turn_metrics không ghi được: OSError" in caplog.text


async def test_record_turn_writes_row_on_real_postgres(pg_connect):
    metrics = TurnMetrics(intent="sql", tokens_in=10, tokens_out=5, tool_calls=1, error_code="ReadError")
    metrics.rate_limited = 2
    metrics.latency_ms.update(understand=12.5, total=40.0)
    request = ChatRequest(conversationId="c-1", message="x")
    await make_record_turn(pg_connect, "llama-test", "baseline")(request, metrics)
    with pg_connect() as connection:
        row = connection.execute(
            "SELECT conversation_hash, variant, intent, latency_ms, tokens_in, tokens_out, tool_calls, "
            "model, error_code, rate_limited FROM turn_metrics"
        ).fetchone()
    assert row == (conversation_hash("c-1"), "baseline", "sql", {"understand": 12.5, "total": 40.0}, 10, 5, 1,
                   "llama-test", "ReadError", 2)  # fmt: skip


async def test_rate_limited_responses_are_counted_in_turn(monkeypatch):
    async def no_sleep(seconds):
        return None

    monkeypatch.setattr("chatbot.llm.client.asyncio.sleep", no_sleep)
    responses = iter([httpx.Response(429), httpx.Response(429), httpx.Response(200, text="data: [DONE]")])
    transport = httpx.MockTransport(lambda _: next(responses))
    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=transport)
    metrics = start_turn()
    assert [token async for token in chat.stream([{"role": "user", "content": "hi"}])] == []
    assert metrics.rate_limited == 2
