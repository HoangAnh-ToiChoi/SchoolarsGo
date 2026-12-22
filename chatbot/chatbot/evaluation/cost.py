"""Chi phí LLM của một lượt eval, tính từ số token đã ghi và giá niêm yết (telemetry/pricing.py)."""

from chatbot.evaluation.store import RunStore, read_jsonl
from chatbot.telemetry.pricing import PRICE_DATE, cost_usd


def stage_cost(rows: list[dict], model: str) -> dict:
    # Lượt cũ không ghi token của giám khảo: để trống chi phí, không ghi là 0 đồng
    known = [row["tokens"] for row in rows if any(row.get("tokens") or [])]
    tokens_in, tokens_out = (sum(tokens[i] for tokens in known) for i in (0, 1))
    return {
        "model": model,
        "n": len(rows),
        "noTokens": len(rows) - len(known),
        "tokensIn": tokens_in,
        "tokensOut": tokens_out,
        "usd": cost_usd(model, tokens_in, tokens_out) if known else None,
    }


def cost_table(store: RunStore) -> dict | None:
    if not (store.folder / "config.json").exists():
        return None
    config = store.read_json("config.json")
    # Đọc mọi dòng, không chỉ dòng cuối của mỗi câu: lần chạy lại cũng tốn tiền
    logged = {
        name: read_jsonl(store.folder / f"{name}.jsonl") for name in ("understand", "generate", "judge")
    }
    called = {
        "understand": [] if config.get("raw") else logged["understand"],
        "generate": [row for row in logged["generate"] if not row["canned"]],
        "judge": logged["judge"],
    }
    models = {"understand": config["llm"], "generate": config["llm"], "judge": config["judge"]}
    stages = {name: stage_cost(rows, models[name]) for name, rows in called.items() if rows}
    costs = [row["usd"] for row in stages.values()]
    answering = [stages[name]["usd"] for name in ("understand", "generate") if name in stages]
    answers = len({row["id"] for row in logged["generate"]})
    return {
        "priceDate": PRICE_DATE,
        "stages": stages,
        "perAnswerUsd": sum(answering) / answers if answers and None not in answering else None,
        "totalUsd": None if None in costs else sum(costs),
    }
