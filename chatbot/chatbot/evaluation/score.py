"""Gộp các file giai đoạn thành một dòng điểm mỗi câu, rồi thành bảng tổng hợp (summary.json)."""

from chatbot.evaluation.facts import fact_score
from chatbot.evaluation.judge import faithfulness
from chatbot.evaluation.metrics import (
    grouped,
    mean,
    percentile,
    ranked_scholarships,
    retrieval_scores,
    turn_ms,
)
from chatbot.evaluation.stages import context_docs
from chatbot.evaluation.store import RunStore


def quota_damaged(understood: dict[str, dict], generated: dict[str, dict]) -> list[str]:
    """Câu bị hạn mức LLM làm hỏng: về phân loại từ khóa hoặc lỗi trong một lượt có 429. Phải chạy lại."""
    fallback = {key for key, row in understood.items() if row["fallback"] and row["rateLimited"]}
    failed = {key for key, row in generated.items() if row["error"] and row["rateLimited"]}
    return sorted(fallback | failed)


CORRECTNESS = {"correct": 1.0, "partial": 0.5, "wrong": 0.0}
# Câu "hết hạn", "không có trong dữ liệu": nói đúng tình trạng là xử lý đúng, không bắt phải từ chối
HANDLED_BY_ANSWER = ("stale", "noAnswer")


def kind_of(item: dict) -> str:
    """Bộ câu phiên bản 2 (testV2, devV2) chia nhóm bằng `category`, không có `kind`."""
    return item.get("kind") or item["category"]


def intent_ok(item: dict, intent: str) -> bool | None:
    """None: bộ câu phiên bản 2 không ghi ý định, vì đó là chi tiết của code chứ không phải của câu hỏi."""
    return intent in {item["intent"], *item.get("altIntents", [])} if "intent" in item else None


def canned_correct(item: dict, intent: str) -> float:
    """Câu mẫu không qua giám khảo: đúng khi câu hỏi đúng là loại nhận câu mẫu đó."""
    if "intent" in item:
        return float(intent == item["intent"])
    return float(intent == "outOfScope" and item["expectRefusal"] and not item["scholarshipIds"])


def retrieval_rows(items: list[dict], store: RunStore, variant: str) -> list[dict]:
    """Câu có học bổng đúng (kể cả câu bị đi nhầm nhánh không truy xuất: tính trượt). Câu chưa chạy thì bỏ."""
    understood, retrieved = store.rows("understand"), store.rows("retrieve")
    reranked, corpus = store.rows("rerank"), store.read_json("corpus.json")
    damaged = quota_damaged(understood, store.rows("generate"))
    rows = []
    for item in items:
        if not item["scholarshipIds"] or item["id"] not in retrieved or item["id"] in damaged:
            continue
        found = retrieved[item["id"]]
        scores = reranked.get(item["id"], {}).get("scores")
        docs = context_docs(found, scores if found["candidates"] else [], variant, corpus)
        ranking = ranked_scholarships(docs, set(item.get("ignoreIds", [])))
        rows.append(
            {
                "id": item["id"],
                "kind": kind_of(item),
                "intent": understood[item["id"]]["understanding"]["intent"],
                "usedRag": bool(found["candidates"]),
                **retrieval_scores(item["scholarshipIds"], ranking),
            }
        )
    return rows


def average(rows: list[dict]) -> dict:
    return {"n": len(rows), **{key: mean([row[key] for row in rows]) for key in ("hit5", "mrr10", "recall5")}}


def retrieval_table(rows: list[dict]) -> dict:
    kinds = grouped(rows, lambda row: row["kind"])
    return {"all": average(rows), "byKind": {kind: average(group) for kind, group in kinds.items()}}


def answer_rows(items: list[dict], store: RunStore, variant: str) -> list[dict]:
    understood, generated, judged = store.rows("understand"), store.rows("generate"), store.rows("judge")
    retrieved, reranked = store.rows("retrieve"), store.rows("rerank")
    corpus, damaged = store.read_json("corpus.json"), quota_damaged(understood, generated)
    rows = []
    for item in items:
        turn = generated.get(item["id"])
        if not turn or item["id"] in damaged:
            continue
        verdict = judged.get(item["id"])
        intent = understood[item["id"]]["understanding"]["intent"]
        refused = intent == "outOfScope" if turn["canned"] else (verdict or {}).get("refused")
        scores = reranked.get(item["id"], {}).get("scores")
        docs = context_docs(retrieved[item["id"]], scores or [], variant, corpus)
        facts = fact_score(item, turn["answer"], {doc.scholarshipId for doc in docs})
        faithful = None
        correct = None
        if turn["error"]:
            # Lượt lỗi không có câu trả lời: 0 điểm, không loại khỏi mẫu số
            refused, faithful, correct = False, 0.0, 0.0
        elif turn["canned"]:
            correct = canned_correct(item, intent)
        elif verdict:
            faithful, correct = faithfulness(verdict), CORRECTNESS[verdict["correctness"]]
        rows.append(
            {
                "id": item["id"],
                "kind": kind_of(item),
                "expectRefusal": item["expectRefusal"],
                "intentOk": intent_ok(item, intent),
                "error": turn["error"],
                "canned": turn["canned"],
                "refused": refused,
                "faithfulness": faithful,
                "correctness": correct,
                "factsOk": facts,
                # Giám khảo quên tách khẳng định: đếm riêng để câu không lặng lẽ rời mẫu số faithfulness
                "claimsMissing": bool(verdict) and not verdict["claims"] and not verdict["refused"],
            }
        )
    return rows


def answer_average(rows: list[dict]) -> dict:
    faithful = [row["faithfulness"] for row in rows if row["faithfulness"] is not None]
    correct = [row["correctness"] for row in rows if row["correctness"] is not None]
    waiting = [r for r in rows if not r["canned"] and not r["error"] and r["correctness"] is None]
    return {
        "n": len(rows),
        "errors": sum(bool(row["error"]) for row in rows),
        "notJudged": len(waiting),
        "faithfulness": mean(faithful),
        "faithfulnessN": len(faithful),
        "claimsMissing": sum(row["claimsMissing"] for row in rows),
        "correctness": mean(correct),
        "correctnessN": len(correct),
        "factsOk": mean([float(row["factsOk"]) for row in rows if row["factsOk"] is not None]),
        "factsN": sum(row["factsOk"] is not None for row in rows),
        "intentAccuracy": mean([float(row["intentOk"]) for row in rows if row["intentOk"] is not None]),
    }


def judged_refusals(rows: list[dict]) -> tuple[list[dict], dict]:
    """(câu biết được có từ chối hay không, mẫu số). `notMeasured`: câu giám khảo chưa chấm."""
    decided = [row for row in rows if row["refused"] is not None]
    return decided, {"n": len(decided), "notMeasured": len(rows) - len(decided)}


def refusal_rate(rows: list[dict]) -> dict:
    decided, size = judged_refusals(rows)
    return {**size, "refused": sum(row["refused"] for row in decided)}


def wrong_refusal_rate(rows: list[dict]) -> dict:
    """Từ chối câu có đáp án. Giám khảo ghi `refused` cho cả câu nói đúng là "chưa có hạn đã kiểm": câu đó đã
    được chấm đúng hoàn toàn thì không phải từ chối nhầm. `raw` giữ cách đếm cũ để so với các lượt trước.
    """
    decided, size = judged_refusals(rows)
    wrong = [row for row in decided if row["refused"] and row["correctness"] != 1.0]
    return {**size, "refused": len(wrong), "raw": sum(row["refused"] for row in decided)}


def handled_rate(rows: list[dict]) -> dict:
    """Câu không có đáp án được xử lý đúng: từ chối, hoặc câu đã hết hạn mà nói đúng là đã hết hạn."""
    decided, size = judged_refusals(rows)
    good = [
        row
        for row in decided
        if row["refused"] or (row["kind"] in HANDLED_BY_ANSWER and row["correctness"] == 1.0)
    ]
    return {**size, "handled": len(good)}


def answer_table(rows: list[dict]) -> dict:
    must, answerable = ([row for row in rows if row["expectRefusal"] is flag] for flag in (True, False))
    return {
        "all": answer_average(rows),
        "byKind": {k: answer_average(v) for k, v in grouped(rows, lambda row: row["kind"]).items()},
        "refusal": {k: refusal_rate(v) for k, v in grouped(must, lambda row: row["kind"]).items()},
        "refusalAll": refusal_rate(must),
        "handledAll": handled_rate(must),
        "wrongRefusal": wrong_refusal_rate(answerable),
    }


def latency_table(store: RunStore, variant: str) -> dict:
    """Bỏ lượt dính 429 khỏi phân vị (thời gian chờ gói free), nhưng ghi số lượt bị bỏ."""
    understood, retrieved, reranked = (store.rows(name) for name in ("understand", "retrieve", "rerank"))
    parts: dict[str, list[float]] = {"firstToken": [], "total": []}
    limited = errors = 0
    for item_id, turn in store.rows("generate").items():
        if turn["error"]:
            errors += 1
            continue
        if turn["rateLimited"] or understood[item_id]["rateLimited"]:
            limited += 1
            continue
        rerank = 0.0 if variant == "none" else reranked.get(item_id, {}).get("ms", 0.0)
        first, total = turn_ms(understood[item_id], retrieved[item_id], rerank, turn)
        branch = "rag" if retrieved[item_id]["candidates"] else ("canned" if turn["canned"] else "sql")
        for name, value in (("firstToken", first), ("total", total)):
            parts[name].append(value)
            parts.setdefault(f"{name}:{branch}", []).append(value)
    table = {
        name: {"n": len(values), "p50": percentile(values, 0.5), "p95": percentile(values, 0.95)}
        for name, values in sorted(parts.items())
    }
    return {"parts": table, "excludedRateLimited": limited, "errors": errors}
