"""p50 / p95 / max cho bảng số đo spike (nội suy tuyến tính giữa hai mẫu, như numpy mặc định)."""

import math


def percentile(values: list[float], q: float) -> float:
    if not values:
        return math.nan
    ordered = sorted(values)
    position = (len(ordered) - 1) * q / 100
    low = math.floor(position)
    high = min(low + 1, len(ordered) - 1)
    return ordered[low] + (ordered[high] - ordered[low]) * (position - low)


def summarize(values: list[float]) -> dict[str, float]:
    clean = [value for value in values if value is not None and not math.isnan(value)]
    if not clean:
        return {"n": 0, "p50": math.nan, "p95": math.nan, "max": math.nan, "mean": math.nan}
    return {
        "n": len(clean),
        "p50": percentile(clean, 50),
        "p95": percentile(clean, 95),
        "max": max(clean),
        "mean": sum(clean) / len(clean),
    }
