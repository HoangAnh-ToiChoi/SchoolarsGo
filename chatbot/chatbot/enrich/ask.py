"""Gọi model qua API chuẩn OpenAI (Groq hoặc Ollama), ép khuôn JSON, ghi sổ chi phí và dừng khi chạm trần."""

import json
import time
from pathlib import Path
from typing import TypeVar

import httpx
from pydantic import BaseModel, ValidationError

# USD / 1 triệu token vào, ra: console.groq.com/docs/models, xem 22/12/2026. Model trên Colab: 0 đồng
PRICES = {"openai/gpt-oss-120b": (0.33, 0.71), "openai/gpt-oss-20b": (0.17, 0.36)}
ATTEMPTS = 4
# 429 là hết hạn mức trong phút này, chờ là qua: không tính vào ATTEMPTS
MAX_RATE_WAITS = 15
Output = TypeVar("Output", bound=BaseModel)


class BudgetReached(Exception):
    pass


class Ledger:
    """Sổ cộng dồn qua nhiều lần chạy, để trần chi phí áp cho cả đợt làm chứ không chỉ một lệnh."""

    def __init__(self, path: Path, limit_usd: float) -> None:
        self.path, self.limit = path, limit_usd

    def spent(self) -> float:
        if not self.path.exists():
            return 0.0
        return sum(json.loads(line)["usd"] for line in self.path.read_text(encoding="utf-8").splitlines())

    def allow(self) -> None:
        if self.spent() >= self.limit:
            raise BudgetReached(f"đã dùng {self.spent():.3f} USD, trần {self.limit} USD")

    def add(self, model: str, usage: dict) -> float:
        price_in, price_out = PRICES.get(model, (0.0, 0.0))
        usd = (usage["prompt_tokens"] * price_in + usage["completion_tokens"] * price_out) / 1e6
        with self.path.open("a", encoding="utf-8") as file:
            file.write(json.dumps({"at": time.strftime("%F %T"), "model": model, "usd": usd, **usage}) + "\n")
        return usd


def wait_seconds(response: httpx.Response) -> float:
    return min(max(float(response.headers.get("retry-after") or 2), 1.0), 60.0)


def ask(
    client: httpx.Client,
    ledger: Ledger,
    model: str,
    system: str,
    user: str,
    shape: type[Output],
    seed: int,
) -> tuple[Output, float]:
    """Trả (kết quả đúng khuôn, chi phí). JSON hỏng hoặc 429 / 5xx thì gọi lại; lỗi khác ném ra."""
    schema = {"name": "facts", "strict": True, "schema": shape.model_json_schema()}
    body = {
        "model": model,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "temperature": 0,
        "seed": seed,
        "response_format": {"type": "json_schema", "json_schema": schema},
    }
    if model in PRICES:
        body["max_completion_tokens"] = 8000
    else:
        body |= {"max_tokens": 4000, "reasoning_effort": "none"}
    cost, problem = 0.0, ""
    for attempt in range(ATTEMPTS):
        ledger.allow()
        response = client.post("chat/completions", json=body)
        for _ in range(MAX_RATE_WAITS):
            if response.status_code != 429:
                break
            time.sleep(wait_seconds(response))
            response = client.post("chat/completions", json=body)
        if response.status_code == 429 or response.status_code >= 500:
            problem = f"HTTP {response.status_code}"
            time.sleep(wait_seconds(response))
            continue
        if response.status_code == 400 and "json_validate_failed" in response.text:
            problem, body["seed"] = "model trả JSON hỏng", seed + 100 * (attempt + 1)
            continue
        response.raise_for_status()
        payload = response.json()
        usage = {key: payload["usage"][key] for key in ("prompt_tokens", "completion_tokens")}
        cost += ledger.add(model, usage)
        try:
            return shape.model_validate_json(payload["choices"][0]["message"]["content"]), cost
        except ValidationError as error:
            problem, body["seed"] = (
                f"JSON sai khuôn ({error.error_count()} lỗi)",
                seed + 100 * (attempt + 1),
            )
    raise RuntimeError(f"model không trả được kết quả sau {ATTEMPTS} lần: {problem}")
