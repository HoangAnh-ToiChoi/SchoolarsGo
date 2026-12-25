"""Số đo của lượt vừa chạy, gửi cho Express trong sự kiện `metrics` ngay trước `done` để trang chat hiện.

Chỉ gồm số đã đo trong chính lượt đó (telemetry/metrics.py). Mẫu: contracts/chat/turnMetrics.json.
"""

from typing import Any

from chatbot.telemetry.metrics import TurnMetrics
from chatbot.telemetry.pricing import PRICE_DATE, cost_usd


def turn_report(metrics: TurnMetrics, model: str, rerank: str, data_version: str) -> dict[str, Any]:
    # Thiếu usage của dù chỉ một lần gọi model (vd. server không hỗ trợ stream_options) thì để trống cả token
    # lẫn chi phí: trang chat ghi "chưa đo được", không hiện tổng của một phần lượt
    has_tokens = metrics.has_all_usage
    tokens_in, tokens_out = (metrics.tokens_in, metrics.tokens_out) if has_tokens else (None, None)
    # None cả khi model không có trong bảng giá (vd. Ollama trên máy)
    cost = cost_usd(model, tokens_in, tokens_out) if has_tokens else None
    queue = {} if metrics.queue_ms is None else {"queue": metrics.queue_ms}
    return {
        # total tính tới lúc gửi (gồm cả thời gian chờ hàng đợi); dòng turn_metrics ghi sau đó vài ms
        "latencyMs": {**queue, **metrics.latency_ms, "total": metrics.elapsed_ms()},
        "tokensIn": tokens_in,
        "tokensOut": tokens_out,
        "costUsd": cost,
        # Chi phí là ước tính theo bảng giá niêm yết của ngày này, không phải hóa đơn
        "priceDate": PRICE_DATE if cost is not None else None,
        "found": dict(metrics.found),
        "answerBy": metrics.answer_by,
        "model": model,
        "rerank": rerank,
        "dataVersion": data_version,
    }
