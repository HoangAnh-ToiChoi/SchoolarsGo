"""Theo dõi vận hành: phân loại lượt trượt, chi phí, câu hỏi mẫu có đồng ý, cập nhật index định kỳ."""

import threading
from datetime import UTC, date, datetime

import pytest

from chatbot.data.refresh import (
    RefreshLocked,
    RunSummary,
    chat_is_busy,
    is_full_day,
    record_run,
    refresh_lock,
)
from chatbot.schemas.chat import ChatRequest
from chatbot.telemetry.metrics import TurnMetrics
from chatbot.telemetry.outcome import classify
from chatbot.telemetry.pricing import cost_usd
from chatbot.telemetry.samples import purge_samples
from chatbot.telemetry.store import failed_question, make_record_turn

pytestmark = pytest.mark.anyio


def turn(intent="rag", sources=2, head="Học bổng Chevening cấp toàn phần [1].", error=None) -> TurnMetrics:
    metrics = TurnMetrics(intent=intent, error_code=error)
    metrics.sources, metrics.answer_head = sources, head
    return metrics


@pytest.mark.parametrize(
    ("metrics", "expected"),
    [
        (turn(), "answered"),
        (turn(head="Mình chưa có thông tin về hạn nộp của học bổng này."), "noAnswer"),
        (turn(head="Hiện không tìm thấy học bổng nào khớp."), "noAnswer"),
        (turn(sources=0), "noDocs"),
        (turn(intent="outOfScope", sources=0), "outOfScope"),
        (turn(intent="greeting", sources=0), "answered"),
        (turn(intent=None, error="LlmLimited"), "limited"),
        (turn(intent=None, error="ReadError"), "error"),
        (turn(intent=None, error=None), "aborted"),
    ],
)
def test_classify_outcome(metrics, expected):
    assert classify(metrics) == expected


def test_refusal_far_into_answer_still_counts_as_answered():
    # Câu phụ "chưa có thông tin" sau phần đã trả lời: đoạn đầu (120 ký tự) mới quyết định
    metrics = turn()
    metrics.observe(
        {
            "event": "token",
            "data": "Chevening cấp toàn phần học phí và sinh hoạt phí cho thạc sĩ một năm tại Anh, ",
        }
    )
    metrics.observe(
        {"event": "token", "data": "kèm vé máy bay khứ hồi và trợ cấp visa cho người được chọn [1]. "}
    )
    metrics.observe({"event": "token", "data": "Mình chưa có thông tin về số suất năm nay."})
    assert len(metrics.answer_head) == 120 and classify(metrics) == "answered"


def test_observe_counts_sources():
    metrics = TurnMetrics()
    metrics.observe({"event": "sources", "data": [{"n": 1}, {"n": 2}]})
    assert metrics.sources == 2


def test_cost_from_single_price_table():
    assert cost_usd("openai/gpt-oss-20b", 1_000_000, 1_000_000) == pytest.approx(0.53)
    assert cost_usd("llama3.2:3b", 100, 100) is None


def test_failed_question_needs_consent_and_is_masked():
    failed = turn(sources=0)
    question = "Mình là Lan, email lan@example.com, sđt 0912345678 có học bổng nào ở Iceland không?"
    assert failed_question(ChatRequest(message=question), failed) is None
    assert failed_question(ChatRequest(message=question, shareQuestion=True), turn()) is None
    text, outcome, intent = failed_question(ChatRequest(message=question, shareQuestion=True), failed)
    assert "lan@example.com" not in text and "0912345678" not in text
    assert (outcome, intent) == ("noDocs", "rag")


def test_share_question_defaults_to_false_for_old_express():
    assert ChatRequest(message="x").shareQuestion is False


def test_full_pull_on_sunday_or_when_forced():
    assert is_full_day(date(2026, 12, 27)) and not is_full_day(date(2026, 12, 23))
    assert is_full_day(date(2026, 12, 23), forced=True)


def test_second_refresh_is_refused_while_first_runs(tmp_path):
    lock = tmp_path / "refresh.lock"
    inside, release = threading.Event(), threading.Event()

    def hold():
        with refresh_lock(lock):
            inside.set()
            release.wait(5)

    worker = threading.Thread(target=hold)
    worker.start()
    inside.wait(5)
    try:
        with pytest.raises(RefreshLocked), refresh_lock(lock):
            pass
    finally:
        release.set()
        worker.join()
    with refresh_lock(lock):
        pass


async def test_turn_outcome_cost_and_sample_on_real_postgres(pg_connect):
    metrics = turn(sources=0)
    metrics.tokens_in, metrics.tokens_out = 1000, 200
    request = ChatRequest(message="Gọi 0912345678 hỏi học bổng Iceland", shareQuestion=True)
    await make_record_turn(pg_connect, "openai/gpt-oss-20b", "baseline")(request, metrics)
    with pg_connect() as connection:
        outcome, cost = connection.execute("SELECT outcome, cost_usd FROM turn_metrics").fetchone()
        sample = connection.execute("SELECT text_masked, outcome, intent FROM question_samples").fetchone()
    assert outcome == "noDocs" and float(cost) == pytest.approx(0.000242)
    assert "0912345678" not in sample[0] and sample[1:] == ("noDocs", "rag")


def test_refresh_helpers_on_real_postgres(pg_connect):
    with pg_connect() as connection:
        assert not chat_is_busy(connection)
        connection.execute(
            "INSERT INTO turn_metrics (variant, model, latency_ms) VALUES ('baseline', 'm', '{}')"
        )
        assert chat_is_busy(connection)
        connection.execute(
            "INSERT INTO question_samples (text_masked, created_at) "
            "VALUES ('cũ', now() - interval '91 days'), ('mới', now())"
        )
        assert purge_samples(connection) == 1
        record_run(
            connection, RunSummary(started_at=datetime.now(UTC), full_pull=True, changed=3, error_code=None)
        )
        assert connection.execute("SELECT full_pull, changed FROM index_runs").fetchone() == (True, 3)
