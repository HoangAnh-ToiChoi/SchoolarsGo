"""Số đo của lượt vừa chạy, gửi cho Express trong sự kiện `metrics` ngay trước `done` để trang chat hiện.

Chỉ gồm số đã đo trong chính lượt đó (telemetry/metrics.py). Mẫu: contracts/chat/turnMetrics.json.
"""

from typing import Any

from chatbot.telemetry.metrics import TurnMetrics
from chatbot.telemetry.pricing import cost_usd


def turn_report(metrics: TurnMetrics, model: str, rerank: str, data_version: str) -> dict[str, Any]:
    return {
        # total tính tới lúc gửi (gồm cả thời gian chờ hàng đợi); dòng turn_metrics ghi sau đó vài ms
        "latencyMs": {**metrics.latency_ms, "total": metrics.elapsed_ms()},
        "tokensIn": metrics.tokens_in,
        "tokensOut": metrics.tokens_out,
        # None khi model không có trong bảng giá (vd. Ollama trên máy)
        "costUsd": cost_usd(model, metrics.tokens_in, metrics.tokens_out),
        "found": dict(metrics.found),
        "sources": metrics.sources,
        "model": model,
        "rerank": rerank,
        "dataVersion": data_version,
    }
