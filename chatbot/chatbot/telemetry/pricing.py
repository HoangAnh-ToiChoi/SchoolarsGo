"""Bảng giá duy nhất của chatbot: dùng cho turn_metrics và báo cáo eval."""

# USD / 1 triệu token (vào, ra). Nguồn: https://console.groq.com/docs/models
PRICE_DATE = "2026-12-22"
PRICES = {
    "openai/gpt-oss-20b": (0.17, 0.36),
    "openai/gpt-oss-120b": (0.33, 0.71),
    "qwen/qwen3.8-27b": (0.80, 4.00),
}


def cost_usd(model: str, tokens_in: int, tokens_out: int) -> float | None:
    """None khi model không có trong bảng giá (vd. Ollama trên máy): không coi là miễn phí."""
    if model not in PRICES:
        return None
    price_in, price_out = PRICES[model]
    return (tokens_in * price_in + tokens_out * price_out) / 1_000_000
