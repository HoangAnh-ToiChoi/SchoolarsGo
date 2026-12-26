"""Trần chi tiêu Groq (HTTP 400 blocked_api_access, spend_limit_reached) và chi phí tính từ token."""

import httpx
import pytest

from chatbot.cli.evaluate import summarize
from chatbot.evaluation.cost import cost_table
from chatbot.evaluation.loop import BLOCKED_EXIT
from chatbot.evaluation.quota import PacedChat, SpendBlocked
from chatbot.evaluation.report import render
from chatbot.evaluation.runner import run_stage
from chatbot.evaluation.stages import understand_item
from chatbot.evaluation.store import RunStore
from chatbot.llm.client import LlmBlocked, LlmLimited, OpenAICompatibleChat
from chatbot.telemetry.pricing import PRICES, cost_usd
from tests.test_api import CONTRACTS, contract_text, make_app, post_chat
from tests.test_eval_loop import make_loop

pytestmark = pytest.mark.anyio

BLOCKED = {"error": {"message": "spend limit", "type": "invalid_request_error", "code": "blocked_api_access"}}
HI = [{"role": "user", "content": "hi"}]
ITEM = {"id": "g1", "question": "hỏi", "history": [], "asOf": "2026-12-22"}


def chat_returning(status: int, body) -> tuple[OpenAICompatibleChat, list]:
    hits = []

    def handler(request: httpx.Request) -> httpx.Response:
        hits.append(request)
        return httpx.Response(status, json=body)

    return OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(handler)), hits


@pytest.mark.parametrize("code", ["blocked_api_access", "spend_limit_reached"])
async def test_spend_block_counts_as_limited_and_is_not_retried(code):
    chat, hits = chat_returning(400, {"error": {**BLOCKED["error"], "code": code}})
    with pytest.raises(LlmBlocked) as caught:
        await chat.complete_json(HI, {"type": "object"})
    assert isinstance(caught.value, LlmLimited) and len(hits) == 1
    with pytest.raises(LlmBlocked):
        [token async for token in chat.stream(HI)]


@pytest.mark.parametrize("body", [{"error": {"code": "json_validate_failed"}}, {"error": "x"}, [], "x"])
async def test_other_400_stays_an_http_error(body):
    chat, _ = chat_returning(400, body)
    with pytest.raises(httpx.HTTPStatusError):
        await chat.complete_json(HI, {"type": "object"})


async def test_spend_block_uses_the_limited_contract():
    async def blocked(request):
        raise LlmBlocked()

    response = await post_chat(make_app(understand=blocked), (CONTRACTS / "chatRequest.json").read_bytes())
    assert response.text == contract_text("sse.limited.txt")


async def test_eval_stops_without_writing_a_damaged_row(tmp_path):
    chat, hits = chat_returning(400, BLOCKED)
    store, paced = RunStore(tmp_path), PacedChat(chat)

    async def job(item):
        return await understand_item(item, paced)

    # wait=True vẫn phải dừng: chờ không làm trần chi tiêu biến mất
    with pytest.raises(SpendBlocked):
        await run_stage([ITEM], store, "understand", job, wait=True)
    assert store.rows("understand") == {} and len(hits) == 1


def test_loop_stops_on_spend_block(tmp_path, monkeypatch):
    loop, stages = make_loop(tmp_path, {}), []

    def run_stage_once(stage, limit=0):
        stages.append(stage)
        return BLOCKED_EXIT

    monkeypatch.setattr(loop, "run_stage", run_stage_once)
    assert loop.run() is False
    assert stages == ["understand"]


def test_cost_of_one_million_tokens_is_the_listed_price():
    for model, (price_in, price_out) in PRICES.items():
        assert cost_usd(model, 1_000_000, 0) == pytest.approx(price_in)
        assert cost_usd(model, 0, 1_000_000) == pytest.approx(price_out)
    assert cost_usd("qwen3:8b", 1000, 1000) is None


def filled_store(tmp_path, llm: str = "openai/gpt-oss-20b") -> RunStore:
    store = RunStore(tmp_path)
    store.write_json("config.json", {"llm": llm, "judge": "qwen/qwen3.8-27b"})
    timing = {"ms": 1.0, "rateLimited": 0}
    intent = {"understanding": {"intent": "rag"}, "fallback": False, **timing}
    store.append("understand", {"id": "a", **intent, "tokens": [1000, 100]})
    store.append("understand", {"id": "b", **intent, "tokens": [1000, 100]})
    answer = {"canned": False, "error": None, "answer": "x", "ttftMs": 1.0, **timing}
    store.append("generate", {"id": "a", **answer, "error": "ReadTimeout", "tokens": [2000, 0]})
    store.append("generate", {"id": "a", **answer, "tokens": [2000, 500]})
    store.append("generate", {"id": "b", **answer, "canned": True, "tokens": [0, 0]})
    store.append("judge", {"id": "a"})
    store.write_json("corpus.json", {})
    return store


def test_cost_table_counts_reruns_and_flags_missing_tokens(tmp_path):
    cost = cost_table(filled_store(tmp_path))
    assert cost["stages"]["generate"]["tokensIn"] == 4000 and cost["stages"]["generate"]["n"] == 2
    assert cost["stages"]["judge"]["noTokens"] == 1
    assert cost["stages"]["judge"]["usd"] is None and cost["totalUsd"] is None
    answering = (6000 * 0.17 + 700 * 0.36) / 1_000_000
    assert cost["perAnswerUsd"] == pytest.approx(answering / 2)
    store = RunStore(tmp_path)
    (store.folder / "judge.jsonl").unlink()
    store.append("judge", {"id": "a", "tokens": [1000, 200]})
    assert cost_table(store)["totalUsd"] == pytest.approx(answering + 0.0016)


def test_unpriced_model_is_not_reported_as_free(tmp_path):
    cost = cost_table(filled_store(tmp_path, llm="qwen3:8b"))
    assert cost["totalUsd"] is None and cost["perAnswerUsd"] is None


def test_report_shows_cost(tmp_path):
    empty = RunStore(tmp_path / "empty")
    empty.write_json("config.json", {"llm": "openai/gpt-oss-20b", "judge": "qwen/qwen3.8-27b"})
    empty.write_json("corpus.json", {})
    summary = summarize([], empty, "none")
    assert "Chi phí LLM" in render("x", summary)
    text = render("x", {**summary, "cost": cost_table(filled_store(tmp_path / "filled"))})
    assert "openai/gpt-oss-20b" in text and "0.00064 USD" in text
