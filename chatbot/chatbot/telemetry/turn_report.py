"""Số đo của lượt vừa chạy, gửi cho Express trong sự kiện `metrics` ngay trước `done` để trang chat hiện.

Chỉ gồm số đã đo trong chính lượt đó (telemetry/metrics.py). Mẫu: contracts/chat/turnMetrics.json.
"""

from typing import Any

from chatbot.telemetry.metrics import TurnMetrics
from chatbot.telemetry.pricing import cost_usd


def turn_report(metrics: TurnMetrics, model: str, rerank: str, data_version: str) -> dict[str, Any]:
    # API không trả usage (vd. server không hỗ trợ stream_options): để trống, trang chat ghi "chưa đo được"
    tokens_in, tokens_out = (
        (metrics.tokens_in, metrics.tokens_out) if metrics.usage_reported else (None, None)
    )
    return {
        # total tính tới lúc gửi (gồm cả thời gian chờ hàng đợi); dòng turn_metrics ghi sau đó vài ms
        "latencyMs": {**metrics.latency_ms, "total": metrics.elapsed_ms()},
        "tokensIn": tokens_in,
        "tokensOut": tokens_out,
        # None khi model không có trong bảng giá (vd. Ollama trên máy) hoặc không có số token
        "costUsd": cost_usd(model, tokens_in, tokens_out) if metrics.usage_reported else None,
        "found": dict(metrics.found),
        "sources": metrics.sources,
        "model": model,
        "rerank": rerank,
        "dataVersion": data_version,
    }
