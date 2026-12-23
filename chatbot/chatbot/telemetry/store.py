"""Ghi một dòng turn_metrics mỗi lượt live (migration 002, 004, 005, 010) và câu hỏi trượt nếu được đồng ý.

Lỗi ghi không được làm hỏng câu trả lời.
"""

import asyncio
import hashlib
import logging
from collections.abc import Callable

import psycopg
from psycopg.types.json import Jsonb

from chatbot.llm.redact import redact_pii
from chatbot.schemas.chat import ChatRequest
from chatbot.telemetry.metrics import TurnMetrics
from chatbot.telemetry.outcome import FAILED, classify
from chatbot.telemetry.pricing import cost_usd
from chatbot.telemetry.samples import purge_samples

logger = logging.getLogger("scholarsgo.chatbot")
INSERT_SQL = (
    "INSERT INTO turn_metrics (conversation_hash, variant, intent, latency_ms, tokens_in, tokens_out, "
    "tool_calls, model, error_code, rate_limited, outcome, cost_usd, wrong_days) "
    "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
)
# Đếm mọi lượt, kể cả lượt bị ngắt sớm (chưa ghi được token nhưng Groq có thể đã tính tiền)
TURNS_SQL = "SELECT count(*) FROM turn_metrics WHERE created_at > now() - interval '1 day'"
SAMPLE_SQL = "INSERT INTO question_samples (text_masked, outcome, intent) VALUES (%s, %s, %s)"


def conversation_hash(conversation_id: str | None) -> str | None:
    # Không lưu id gốc: bảng số đo không nối ngược được về hội thoại trên Supabase
    return hashlib.sha256(conversation_id.encode()).hexdigest() if conversation_id else None


def turn_params(request: ChatRequest, metrics: TurnMetrics, model: str, variant: str) -> tuple:
    return (
        conversation_hash(request.conversationId),
        variant,
        metrics.intent,
        Jsonb(metrics.latency_ms),
        metrics.tokens_in,
        metrics.tokens_out,
        metrics.tool_calls,
        model,
        metrics.error_code,
        metrics.rate_limited,
        classify(metrics),
        cost_usd(model, metrics.tokens_in, metrics.tokens_out),
        metrics.wrong_days,
    )


def failed_question(request: ChatRequest, metrics: TurnMetrics) -> tuple | None:
    """Câu trượt để bổ sung dữ liệu / goldset; None khi người dùng chưa đồng ý hoặc lượt không trượt."""
    outcome = classify(metrics)
    if not request.shareQuestion or outcome not in FAILED:
        return None
    return (redact_pii(request.message), outcome, metrics.intent)


def _insert(connect: Callable[[], psycopg.Connection], params: tuple, sample: tuple | None) -> None:
    with connect() as connection:
        connection.execute(INSERT_SQL, params)
        if sample:
            connection.execute(SAMPLE_SQL, sample)
        purge_samples(connection)


def make_record_turn(connect: Callable[[], psycopg.Connection], model: str, variant: str):
    async def record_turn(request: ChatRequest, metrics: TurnMetrics) -> None:
        try:
            params = turn_params(request, metrics, model, variant)
            await asyncio.to_thread(_insert, connect, params, failed_question(request, metrics))
        except Exception as exc:
            # Postgres tắt / lỗi schema: chỉ mất số đo, người dùng vẫn có câu trả lời
            logger.warning("turn_metrics không ghi được: %s", type(exc).__name__)

    return record_turn


def make_over_limit(connect: Callable[[], psycopg.Connection], limit: int):
    """Trần số lượt trong 24 giờ qua của cả hệ thống, để chi phí Groq không vượt mức đã duyệt."""

    def count() -> int:
        with connect() as connection:
            return connection.execute(TURNS_SQL).fetchone()[0]

    async def is_over_limit() -> bool:
        try:
            return await asyncio.to_thread(count) >= limit
        except Exception as exc:
            # Không đếm được thì cho đi tiếp: Postgres hỏng thật thì lượt chat tự báo lỗi ở bước tra cứu
            logger.warning("không đếm được số lượt trong ngày: %s", type(exc).__name__)
            return False

    return is_over_limit
