"""Cổng đạt / không đạt của spike T9.

Ngưỡng theo plan (ragChatbotPart1Plan T9 + thiết kế mục 8): tổng tới chữ đầu ≤ 8 s, prefill ≤ 4 s,
encode + Qdrant ≤ 0,3 s, không swap đáng kể. Plan không ghi tốc độ sinh, swap "đáng kể" và pressure:
dùng mặc định đã chốt 21/12 (≥ 10 token/s, swap tăng < 1 GB, pressure không lên đỏ).
"""

import math
from dataclasses import dataclass

from chatbot.spike.probes import PRESSURE_RED
from chatbot.spike.stats import summarize
from chatbot.spike.turn import TurnResult

E2E_TTFT_P95_MAX_S = 8.0
PREFILL_P50_MAX_S = 4.0
ENCODE_SEARCH_P95_MAX_S = 0.3
TPS_P50_MIN = 10.0
SWAP_GROWTH_MAX_MB = 1024.0


@dataclass(frozen=True)
class Check:
    name: str
    value: float | None
    limit: str
    passed: bool


def turn_summary(turns: list[TurnResult]) -> dict[str, dict]:
    def pick(getter) -> list[float]:
        return [value for turn in turns if (value := getter(turn)) is not None]

    return {
        "encodeS": summarize(pick(lambda t: t.encodeS)),
        "searchS": summarize(pick(lambda t: t.searchS)),
        "encodeSearchS": summarize(pick(lambda t: t.encodeS + t.searchS)),
        "ttftS": summarize(pick(lambda t: t.generation.ttftS)),
        "e2eTtftS": summarize(pick(lambda t: t.e2eTtftS)),
        "prefillS": summarize(pick(lambda t: t.generation.prefillS)),
        "promptTokens": summarize(pick(lambda t: t.generation.promptTokens)),
        "outputTokens": summarize(pick(lambda t: t.generation.outputTokens)),
        "totalS": summarize(pick(lambda t: t.generation.totalS)),
        "serverTps": summarize(pick(lambda t: t.generation.serverTps)),
        "wallTps": summarize(pick(lambda t: t.generation.wallTps)),
    }


def time_for_300_tokens(summary: dict[str, dict]) -> float:
    """Quy đổi từ số đo: TTFT p50 + 299 token còn lại ở tốc độ p50 (câu trả lời thật có thể ngắn hơn 300)."""
    tps = summary["serverTps"]["p50"]
    return summary["ttftS"]["p50"] + 299 / tps if tps and not math.isnan(tps) else math.nan


def _at_most(name: str, value: float | None, limit: float, unit: str) -> Check:
    ok = value is not None and not math.isnan(value) and value <= limit
    return Check(name, value, f"≤ {limit:g} {unit}", ok)


def evaluate(summary: dict[str, dict], memory: dict, errors: int = 0) -> list[Check]:
    tps = summary["serverTps"]["p50"]
    swap = memory.get("swapGrowthMb")
    pressure = memory.get("pressureMax")
    return [
        _at_most("Tổng tới chữ đầu p95", summary["e2eTtftS"]["p95"], E2E_TTFT_P95_MAX_S, "s"),
        _at_most("Prefill p50", summary["prefillS"]["p50"], PREFILL_P50_MAX_S, "s"),
        _at_most("Encode + Qdrant p95", summary["encodeSearchS"]["p95"], ENCODE_SEARCH_P95_MAX_S, "s"),
        Check(
            "Token/s p50",
            tps,
            f"≥ {TPS_P50_MIN:g}",
            tps is not None and not math.isnan(tps) and tps >= TPS_P50_MIN,
        ),
        _at_most("Swap tăng", swap, SWAP_GROWTH_MAX_MB, "MB"),
        Check("Lượt lỗi / quá hạn", errors, "0", errors == 0),
        Check(
            "Memory pressure cao nhất", pressure, "không đỏ", pressure is not None and pressure < PRESSURE_RED
        ),
    ]


def passed(checks: list[Check]) -> bool:
    return all(check.passed for check in checks)
