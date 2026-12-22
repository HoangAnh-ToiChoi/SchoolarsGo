"""Ghi một dòng turn_metrics mỗi lượt live (migration 002, cột lỗi / 429 ở 004).

Lỗi ghi không được làm hỏng câu trả lời.
"""

import asyncio
import hashlib
import logging
from collections.abc import Callable

import psycopg
from psycopg.types.json import Jsonb

from chatbot.schemas.chat import ChatRequest
from chatbot.telemetry.metrics import TurnMetrics

logger = logging.getLogger("scholarsgo.chatbot")
INSERT_SQL = (
    "INSERT INTO turn_metrics (conversation_hash, variant, intent, latency_ms, tokens_in, tokens_out, "
    "tool_calls, model, error_code, rate_limited) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
)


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
    )


def _insert(connect: Callable[[], psycopg.Connection], params: tuple) -> None:
    with connect() as connection:
        connection.execute(INSERT_SQL, params)


def make_record_turn(connect: Callable[[], psycopg.Connection], model: str, variant: str):
    async def record_turn(request: ChatRequest, metrics: TurnMetrics) -> None:
        try:
            await asyncio.to_thread(_insert, connect, turn_params(request, metrics, model, variant))
        except Exception as exc:
            # Postgres tắt / lỗi schema: chỉ mất số đo, người dùng vẫn có câu trả lời
            logger.warning("turn_metrics không ghi được: %s", type(exc).__name__)

    return record_turn
