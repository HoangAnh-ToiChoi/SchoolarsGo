"""Eval: công thức chấm, chạy tiếp, hết hạn mức. Không mạng, không model, không đọc eval/results/."""

import importlib.util
import json
from pathlib import Path

import httpx
import pytest

from chatbot.evaluation import score
from chatbot.evaluation.judge import faithfulness, judge_item, judge_messages
from chatbot.evaluation.metrics import percentile, ranked_scholarships, retrieval_scores, turn_ms
from chatbot.evaluation.quota import PacedChat, QuotaExhausted, pace_seconds
from chatbot.evaluation.report import render
from chatbot.evaluation.runner import available_variants, run_stage
from chatbot.evaluation.stages import context_docs, generate_item, rag_ids, retrieve_item, understand_item
from chatbot.evaluation.store import ConfigChanged, RunStore
from chatbot.llm.client import OpenAICompatibleChat
from chatbot.llm.mock import MockChat
from chatbot.schemas.chat import Doc, Understanding

LOCK_CHECK = Path(__file__).resolve().parents[1] / "eval/checkLock.py"
spec = importlib.util.spec_from_file_location("checkLock", LOCK_CHECK)
check_lock = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_lock)


def make_item(item_id: str = "g1", **fields) -> dict:
    base = {
        "id": item_id, "kind": "single", "intent": "rag", "question": "điều kiện học bổng A", "history": [],
        "scholarshipIds": ["a"], "answer": "mẫu", "expectRefusal": False, "asOf": "2026-12-22",
    }  # fmt: skip
    return {**base, **fields}


def make_doc(sid: str) -> Doc:
    return Doc(
        id=f"c-{sid}", title=sid, url=f"/{sid}", kind="scholarship", text=f"về {sid}", scholarshipId=sid
    )


CORPUS = {f"c-{sid}": make_doc(sid).model_dump() for sid in "abcdefgh"}


class ReadyChat(MockChat):
    async def ready(self) -> None:
        return None


def test_ignored_scholarships_leave_the_ranking():
    docs = [make_doc("x"), make_doc("b"), make_doc("b"), make_doc("a")]
    assert ranked_scholarships(docs, {"x"}) == ["b", "a"]


def test_retrieval_scores():
    ranking = ["b", "a", "c", "d", "e", "f"]
    assert retrieval_scores(["a", "f"], ranking) == {"hit5": 1.0, "mrr10": 0.5, "recall5": 0.5}
    # Đúng ở hạng 6: trượt hit@5 nhưng vẫn có điểm MRR@10
    assert retrieval_scores(["f"], ranking) == {"hit5": 0.0, "mrr10": 1 / 6, "recall5": 0.0}
    assert retrieval_scores(["z"], []) == {"hit5": 0.0, "mrr10": 0.0, "recall5": 0.0}


def test_percentile_is_a_measured_value():
    assert percentile([], 0.5) is None
    assert percentile([4, 1, 3, 2], 0.5) == 2
    assert percentile(list(range(1, 21)), 0.95) == 19


def test_turn_time_takes_the_slower_parallel_branch():
    generated = {"ttftMs": 10, "ms": 50}
    assert turn_ms({"ms": 100}, {"sqlMs": 20, "ragMs": 30}, 40, generated) == (180, 220)


def test_rag_ids_by_variant():
    candidates = [f"c{i}" for i in range(10)]
    scores = [0.0] * 9 + [1.0]
    assert rag_ids(candidates, None, "none") == candidates[:5]
    assert rag_ids(candidates, scores, "bge")[0] == "c9"
    # bge8 chỉ xét 8 ứng viên đầu nên không thấy c9
    assert "c9" not in rag_ids(candidates, scores, "bge8")
    with pytest.raises(ValueError, match="thiếu điểm rerank"):
        rag_ids(candidates, None, "bge")


def test_store_resumes_and_rejects_changed_config(tmp_path):
    store = RunStore(tmp_path / "dev")
    store.open_run({"commit": "1", "llm": "x"})
    store.open_run({"commit": "2", "llm": "x"})
    with pytest.raises(ConfigChanged, match="llm"):
        store.open_run({"commit": "2", "llm": "y"})
    store.append("generate", {"id": "g1", "error": "ReadTimeout"})
    store.append("generate", {"id": "g1", "error": None})
    assert store.rows("generate") == {"g1": {"id": "g1", "error": None}}


@pytest.mark.anyio
async def test_run_stage_skips_done_and_retries_failed(tmp_path):
    store = RunStore(tmp_path)
    store.append("generate", {"id": "g1", "error": None})
    store.append("generate", {"id": "g2", "error": "ReadTimeout"})
    seen = []

    async def job(item):
        seen.append(item["id"])
        return {"id": item["id"], "error": None}

    assert await run_stage([make_item("g1"), make_item("g2"), make_item("g3")], store, "generate", job) == 2
    assert seen == ["g2", "g3"]


@pytest.mark.anyio
async def test_run_stage_records_error_after_retries(tmp_path):
    store, calls = RunStore(tmp_path), []

    async def job(item):
        calls.append(item["id"])
        raise httpx.ReadTimeout("chậm")

    await run_stage(
        [make_item()], store, "generate", job, on_error=lambda item, e: {"id": item["id"], "error": e}
    )
    assert len(calls) == 3
    assert store.rows("generate")["g1"]["error"] == "ReadTimeout"


@pytest.mark.anyio
async def test_run_stage_stops_when_daily_quota_is_gone(tmp_path):
    async def job(item):
        raise QuotaExhausted(3600)

    store = RunStore(tmp_path)
    with pytest.raises(QuotaExhausted):
        await run_stage([make_item()], store, "understand", job)
    # Câu chưa chạy không để lại dòng nào: lần sau chạy lại từ đúng câu này
    assert store.rows("understand") == {}


def make_paced(handler, reserve: int = 0) -> PacedChat:
    chat = OpenAICompatibleChat("http://llm/v1", "m", transport=httpx.MockTransport(handler))
    return PacedChat(chat, reserve)


@pytest.mark.anyio
async def test_quota_error_does_not_become_keyword_fallback(monkeypatch):
    async def no_sleep(seconds):
        return None

    monkeypatch.setattr("asyncio.sleep", no_sleep)
    paced = make_paced(lambda request: httpx.Response(429, headers={"retry-after": "864"}))
    with pytest.raises(QuotaExhausted) as caught:
        await understand_item(make_item(), paced)
    assert caught.value.retry_after == 864


@pytest.mark.anyio
async def test_reserve_keeps_requests_for_users():
    body = {"choices": [{"message": {"content": "{}"}}]}
    headers = {"x-ratelimit-remaining-requests": "5"}
    paced = make_paced(lambda request: httpx.Response(200, json=body, headers=headers), reserve=5)
    await paced.ready()
    await paced.complete_json([], {})
    with pytest.raises(QuotaExhausted):
        await paced.ready()


def test_pace_waits_for_missing_tokens():
    headers = {"x-ratelimit-limit-tokens": "8000", "x-ratelimit-remaining-tokens": "1000"}
    assert pace_seconds(headers) == 30.0
    assert pace_seconds({**headers, "x-ratelimit-remaining-tokens": "6000"}) == 0.0
    assert pace_seconds({}) == 0.0


@pytest.mark.anyio
async def test_understand_marks_fallback():
    class BrokenJson(ReadyChat):
        async def complete_json(self, messages, schema):
            raise ValueError("JSON hỏng")

    row = await understand_item(make_item(), BrokenJson())
    assert row["fallback"] is True
    assert row["understanding"]["intent"] == "rag"


@pytest.mark.anyio
async def test_retrieve_only_runs_routed_branches():
    out = Understanding(rewrittenVi="x", queryEn="x", intent="outOfScope")
    row = await retrieve_item(make_item(), out, encoder=None, qdrant=None, connect=None)
    assert row["sqlDocs"] == [] and row["candidates"] == []


@pytest.mark.anyio
async def test_generate_canned_and_live():
    canned = await generate_item(make_item(), "outOfScope", [], ReadyChat())
    assert canned["canned"] and canned["tokens"] == [0, 0]
    live = await generate_item(make_item(), "rag", [make_doc("a")], ReadyChat())
    assert live["answer"] and not live["canned"] and live["error"] is None


@pytest.mark.anyio
async def test_judge_item_counts_claims_and_rejects_bad_verdict():
    class Judge(ReadyChat):
        verdict = {
            "claims": [{"claim": "x", "supported": True}, {"claim": "y", "supported": False}],
            "correctness": "partial", "refused": False, "reason": "",
        }  # fmt: skip

        async def complete_json(self, messages, schema):
            assert "đáp án" in messages[0]["content"] and "về a" in messages[1]["content"]
            return self.verdict

    judge = Judge()
    row = await judge_item(make_item(), "trả lời", [make_doc("a")], judge)
    assert faithfulness(row) == 0.5
    assert faithfulness({"claims": []}) is None
    judge.verdict = {**judge.verdict, "refused": None}
    with pytest.raises(ValueError):
        await judge_item(make_item(), "trả lời", [make_doc("a")], judge)


def fill(store: RunStore, item_id: str, intent: str, candidates: list[str], turn: dict, verdict=None) -> None:
    understanding = {"rewrittenVi": "x", "queryEn": "x", "intent": intent, "filters": {}}
    row = {"id": item_id, "understanding": understanding, "ms": 100, "rateLimited": 0, "fallback": False}
    store.append("understand", row)
    found = {"id": item_id, "sqlDocs": [], "candidates": candidates, "sqlMs": 0, "ragMs": 50}
    store.append("retrieve", found)
    base = {"answer": "", "canned": False, "error": None, "ttftMs": 10, "ms": 20, "rateLimited": 0}
    store.append("generate", {"id": item_id, **base, **turn})
    if verdict:
        store.append("judge", {"id": item_id, "reason": "", **verdict})


def test_errors_and_wrong_routes_stay_in_the_denominator(tmp_path):
    store = RunStore(tmp_path)
    store.write_json("corpus.json", CORPUS)
    items = [
        make_item("ok"),
        make_item("lost"),
        make_item("broken"),
        make_item("oos", kind="outOfScope", intent="outOfScope", scholarshipIds=[], expectRefusal=True),
        make_item("made", kind="noData", scholarshipIds=[], expectRefusal=True),
        make_item("todo"),
    ]
    good = {"claims": [{"claim": "x", "supported": True}], "correctness": "correct", "refused": False}
    fill(store, "ok", "rag", ["c-b", "c-a"], {"answer": "đúng"}, good)
    # Câu trong phạm vi bị từ chối bằng câu mẫu: truy xuất trượt và là từ chối nhầm
    fill(store, "lost", "outOfScope", [], {"answer": "mẫu", "canned": True})
    fill(store, "broken", "rag", ["c-a"], {"error": "ReadTimeout"})
    fill(store, "oos", "outOfScope", [], {"answer": "mẫu", "canned": True})
    fill(store, "made", "rag", ["c-b"], {"answer": "bịa"}, {**good, "claims": [], "correctness": "wrong"})

    retrieval = score.retrieval_table(score.retrieval_rows(items, store, "none"))
    assert retrieval["all"]["n"] == 3
    assert retrieval["all"]["hit5"] == pytest.approx(2 / 3)
    answers = score.answer_table(score.answer_rows(items, store, "none"))
    assert answers["all"]["errors"] == 1
    assert answers["all"]["claimsMissing"] == 1
    # ok = 1, broken = 0; câu mẫu và câu không có khẳng định không có điểm faithfulness
    assert (answers["all"]["faithfulness"], answers["all"]["faithfulnessN"]) == (0.5, 2)
    # ok = 1, oos = 1 (câu mẫu đúng chỗ); lost, broken, made = 0
    assert (answers["all"]["correctness"], answers["all"]["correctnessN"]) == (0.4, 5)
    assert answers["refusalAll"] == {"n": 2, "notMeasured": 0, "refused": 1}
    assert answers["wrongRefusal"] == {"n": 3, "notMeasured": 0, "refused": 1, "raw": 1}
    latency = score.latency_table(store, "none")
    assert latency["errors"] == 1 and latency["parts"]["firstToken"]["n"] == 4
    assert available_variants(store) == ("none",)
    summary = {
        "progress": {"retrieve": [5, 6], "generate": [5, 6]}, "retrieval": {"none": retrieval},
        "retrievalRag": {}, "answers": answers, "latency": latency,
    }  # fmt: skip
    report = render("dev", summary)
    assert "66.7%" in report and "1/2" in report
    # Câu chưa chạy ("todo") và câu không có điểm faithfulness phải hiện ra cạnh tỷ lệ
    assert report.count("Không đo được: 1 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.") == 2
    assert "50.0% (n=2, không đo được 3)" in report


def test_context_docs_put_sql_before_rag():
    found = {"sqlDocs": [make_doc("h").model_dump()], "candidates": ["c-a", "c-b"]}
    assert [d.scholarshipId for d in context_docs(found, [0.1, 0.9], "bge", CORPUS)] == ["h", "b", "a"]


def test_quota_damaged_turn_is_not_scored_as_a_refusal(tmp_path):
    store = RunStore(tmp_path)
    store.write_json("corpus.json", CORPUS)
    items = [make_item("ok"), make_item("cut")]
    fill(store, "ok", "rag", ["c-a"], {"answer": "đúng"})
    fill(store, "cut", "outOfScope", [], {"answer": "mẫu", "canned": True})
    # Hết hạn mức ở bước hiểu câu hỏi → phân loại từ khóa → câu mẫu "ngoài phạm vi"
    store.append("understand", {**store.rows("understand")["cut"], "fallback": True, "rateLimited": 3})
    assert score.quota_damaged(store.rows("understand"), store.rows("generate")) == ["cut"]
    assert [row["id"] for row in score.answer_rows(items, store, "none")] == ["ok"]
    assert [row["id"] for row in score.retrieval_rows(items, store, "none")] == ["ok"]


def test_saying_expired_counts_as_handled_but_not_as_refusal():
    row = {"refused": False, "correctness": 1.0, "kind": "stale"}
    rows = [
        row,
        {**row, "correctness": 0.5},
        {**row, "kind": "noData"},
        {**row, "refused": True, "correctness": 0.0},
        {**row, "refused": None},
    ]
    assert score.handled_rate(rows) == {"n": 4, "notMeasured": 1, "handled": 2}
    assert score.refusal_rate(rows) == {"n": 4, "notMeasured": 1, "refused": 1}


def test_new_questions_without_intent_can_be_scored(tmp_path):
    """testV2, devV2 chia nhóm bằng category, không ghi intent: không được chết ở bước tính điểm."""
    fields = {"category": "noAnswer", "expectRefusal": True, "scholarshipIds": []}
    items = [make_item(key, **fields) for key in ("q1", "q2", "q3")]
    items.append(make_item("q4", category="oneFact"))
    for item in items:
        del item["kind"], item["intent"]
    store = RunStore(tmp_path)
    store.write_json("corpus.json", CORPUS)
    canned = {"answer": "câu mẫu", "canned": True, "error": None}
    said = {"answer": "đã hết hạn ngày 01/12/2026", "canned": False, "error": None}
    verdict = {"claims": [], "refused": False, "correctness": "correct"}
    fill(store, "q1", "outOfScope", [], canned)
    fill(store, "q2", "greeting", [], canned)
    fill(store, "q3", "rag", ["c-a"], said, verdict)
    fill(store, "q4", "outOfScope", [], canned)

    rows = {row["id"]: row for row in score.answer_rows(items, store, "none")}
    assert {key: row["correctness"] for key, row in rows.items()} == {
        "q1": 1.0,
        "q2": 0.0,
        "q3": 1.0,
        "q4": 0.0,
    }
    table = score.answer_table(list(rows.values()))
    # Từ chối, hoặc nói đúng là đã hết hạn, đều là xử lý đúng
    assert table["handledAll"] == {"n": 3, "notMeasured": 0, "handled": 2}
    assert table["all"]["intentAccuracy"] is None
    assert table["wrongRefusal"] == {"n": 1, "notMeasured": 0, "refused": 1, "raw": 1}


def test_right_answer_about_missing_data_is_not_a_wrong_refusal():
    rows = [
        {"refused": True, "correctness": 1.0},
        {"refused": True, "correctness": 0.5},
        {"refused": False, "correctness": 0.0},
        {"refused": None, "correctness": None},
    ]
    assert score.wrong_refusal_rate(rows) == {"n": 3, "notMeasured": 1, "refused": 1, "raw": 2}


def test_lock_check_prints_what_each_rate_was_computed_on(tmp_path, monkeypatch, capsys):
    """Chat cũ từng hiện faithfulness 1.0000 mà không nói chỉ tính trên 2 câu."""
    base = {"kind": "oneFact", "intentOk": None, "error": None, "canned": False, "factsOk": None}
    base |= {"claimsMissing": False, "expectRefusal": False, "correctness": 1.0, "refused": False}
    rows = [
        {**base, "faithfulness": 1.0},
        {**base, "faithfulness": None, "refused": None, "correctness": None},
        {**base, "faithfulness": None, "expectRefusal": True, "refused": True},
        {**base, "faithfulness": None, "expectRefusal": True, "refused": None, "correctness": None},
    ]
    tables = {"n": 3, "hit5": 1.0}
    summary = {
        "progress": {"retrieve": [5, 6], "generate": [5, 6]}, "quotaDamaged": ["q5"], "answerRows": rows,
        "retrieval": {"none": {"all": tables}}, "answers": score.answer_table(rows),
    }  # fmt: skip
    nothing = {**summary, "answerRows": [], "answers": score.answer_table([])}
    thresholds = {name: {"min": 0.9} for name in ("hit5", "faithfulness", "handled")}
    lock = {"config": {}, "thresholds": {**thresholds, "wrongRefusal": {"max": 0.1}}}
    for run, data in (("ai", summary), ("rule", nothing)):
        (tmp_path / "results" / run).mkdir(parents=True)
        (tmp_path / f"results/{run}/summary.json").write_text(json.dumps(data), encoding="utf-8")
        (tmp_path / f"results/{run}/config.json").write_text('{"variant": "none"}', encoding="utf-8")
    (tmp_path / "lock.json").write_text(json.dumps(lock), encoding="utf-8")
    monkeypatch.setattr(check_lock, "HERE", tmp_path)

    check_lock.main("ai", "rule", tmp_path / "lock.json")
    printed = capsys.readouterr().out
    for line in (
        "hit5          1.0000 (n=3, không đo được 2)",
        "faithfulness  1.0000 (n=1, không đo được 3)",
        "handled       1.0000 (1/1, không đo được 1)",
        "wrongRefusal  0.0000 (0/1, không đo được 1)",
        "ai: 2 câu chưa chạy hoặc hỏng vì hết hạn mức LLM, không nằm trong n ở trên",
        "chat cũ không có số (0/0, không đo được 0)",
    ):
        assert line in printed, line
    assert check_lock.passed(None, {"max": 0.1}) is False


def test_judge_sees_required_points_only_when_the_question_has_them():
    old = judge_messages(make_item(), "trả lời", [])[1]["content"]
    new = judge_messages(make_item(mustHave=["hạn 15/01/2027", "chỉ cho thạc sĩ"]), "trả lời", [])[1][
        "content"
    ]
    assert "y_bat_buoc" not in old
    assert "<y_bat_buoc>\n- hạn 15/01/2027\n- chỉ cho thạc sĩ\n</y_bat_buoc>" in new
