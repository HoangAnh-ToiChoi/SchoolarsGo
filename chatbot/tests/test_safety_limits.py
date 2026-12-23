import asyncio
import dataclasses

import pytest

from chatbot.api.app import create_app
from chatbot.config.settings import Settings
from chatbot.graph.mock import MOCK_DEPS
from chatbot.schemas.chat import ChatRequest
from chatbot.telemetry.metrics import TurnMetrics
from chatbot.telemetry.samples import make_purge
from chatbot.telemetry.store import make_over_limit, make_record_turn
from tests.conftest import KEY, NOW, make_app
from tests.test_api import contract_text, post_chat

pytestmark = pytest.mark.anyio
OLD_SAMPLE = (
    "INSERT INTO question_samples (text_masked, created_at) "
    "VALUES ('câu cũ', now() - interval '91 days'), ('câu còn hạn', now() - interval '89 days')"
)


def broken_connect():
    raise OSError("Postgres tắt")


def sample_texts(pg_connect) -> list[str]:
    with pg_connect() as connection:
        return [text for (text,) in connection.execute("SELECT text_masked FROM question_samples ORDER BY 1")]


async def test_old_samples_are_deleted_when_the_chatbot_starts(pg_connect):
    with pg_connect() as connection:
        connection.execute(OLD_SAMPLE)
    await make_purge(pg_connect)()
    assert sample_texts(pg_connect) == ["câu còn hạn"]


async def test_old_samples_are_deleted_when_a_new_one_is_saved(pg_connect):
    with pg_connect() as connection:
        connection.execute(OLD_SAMPLE)
    metrics = TurnMetrics(intent="outOfScope")
    record_turn = make_record_turn(pg_connect, "m", "baseline")
    await record_turn(ChatRequest(message="thời tiết hôm nay", shareQuestion=True), metrics)
    assert sample_texts(pg_connect) == ["câu còn hạn", "thời tiết hôm nay"]


async def test_old_samples_are_deleted_even_when_the_turn_saves_none(pg_connect):
    with pg_connect() as connection:
        connection.execute(OLD_SAMPLE)
    await make_record_turn(pg_connect, "m", "baseline")(ChatRequest(message="x"), TurnMetrics(intent="sql"))
    assert sample_texts(pg_connect) == ["câu còn hạn"]


async def test_startup_survives_a_dead_database(caplog):
    await make_purge(broken_connect)()
    assert "chưa xóa được câu hỏi mẫu quá hạn: OSError" in caplog.text


async def test_startup_runs_cleanup():
    ran = []

    async def on_start():
        ran.append(True)

    app = make_app(on_start=on_start)
    async with app.router.lifespan_context(app):
        assert ran == [True]


async def test_daily_limit_counts_every_turn_even_when_it_was_cut_short(pg_connect):
    record_turn = make_record_turn(pg_connect, "m", "baseline")
    for tokens in (120, 80, 0):
        await record_turn(ChatRequest(message="x"), TurnMetrics(intent="sql", tokens_in=tokens))
    with pg_connect() as connection:
        connection.execute(
            "INSERT INTO turn_metrics (variant, model, latency_ms, tokens_in, created_at) "
            "VALUES ('baseline', 'm', '{}', 9, now() - interval '2 days')"
        )
    assert not await make_over_limit(pg_connect, 4)()
    assert await make_over_limit(pg_connect, 3)()


async def test_daily_limit_check_lets_turns_through_when_it_cannot_count():
    assert not await make_over_limit(broken_connect, 1)()


async def test_over_daily_limit_refuses_before_joining_the_queue():
    async def is_over_limit():
        return True

    app = make_app(is_over_limit=is_over_limit)
    response = await post_chat(app, contract_text("chatRequest.json").encode())
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "CHATBOT_LLM_LIMITED"
    assert len(app.state.queue) == 0


async def test_turn_that_runs_too_long_stops_with_an_error_and_frees_the_queue():
    async def slow_understand(request):
        await asyncio.sleep(30)

    recorded = []

    async def record_turn(request, metrics):
        recorded.append(metrics)

    deps = dataclasses.replace(MOCK_DEPS, understand=slow_understand, record_turn=record_turn)
    app = create_app(Settings(key=KEY, turn_timeout_seconds=0.05), deps=deps, clock=lambda: NOW)
    response = await post_chat(app, contract_text("chatRequest.json").encode())
    assert response.text.rstrip().split("\n\n")[-1].startswith("event: error")
    assert "CHATBOT_INTERNAL" in response.text
    assert recorded[0].error_code == "TimeoutError"
    assert len(app.state.queue) == 0
