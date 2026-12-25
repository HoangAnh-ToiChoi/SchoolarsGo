"""Kiểm thử các script và notebook chuẩn bị / đo LoRA viết lại câu hỏi (mục 4.6 SPEC)."""

import importlib.util
import json
import random
from pathlib import Path

import pytest

from chatbot.evaluation.store import RunStore
from chatbot.llm.rewrite_prompt import clean_rewrite, rewrite_messages
from chatbot.schemas.chat import Doc

CHATBOT_ROOT = Path(__file__).resolve().parent.parent
EVAL_DIR = CHATBOT_ROOT / "eval"


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_clean_rewrite_strips_think_block_and_falls_back():
    raw = "<think>suy luận dài dòng\nnhiều dòng</think>\nHạn nộp học bổng MEXT là khi nào?"
    assert clean_rewrite(raw, "còn hạn k") == "Hạn nộp học bổng MEXT là khi nào?"
    assert clean_rewrite("<think>bị cắt giữa chừng", "còn hạn k") == "còn hạn k"
    assert clean_rewrite('"Học bổng DAAD yêu cầu IELTS mấy chấm?"\nGiải thích thêm', "x") == (
        "Học bổng DAAD yêu cầu IELTS mấy chấm?"
    )


def test_rewrite_messages_format():
    turns = [{"role": "user", "content": "Hỏi MEXT"}, {"role": "assistant", "content": "MEXT của Nhật."}]
    msgs = rewrite_messages(turns, "cái đó hạn khi nào")
    assert len(msgs) == 2
    assert msgs[0]["role"] == "system"
    assert "Sinh viên: Hỏi MEXT" in msgs[1]["content"]
    assert "Trợ lý: MEXT của Nhật." in msgs[1]["content"]
    assert "Câu hỏi mới: cái đó hạn khi nào" in msgs[1]["content"]


def test_build_lora_split_never_empties_holdout_on_early_stop():
    mod = load_module("buildLoraData", EVAL_DIR / "buildLoraData.py")
    rows = [{"id": f"lora{i:04d}"} for i in range(779)]
    train, holdout = mod.split_train_holdout(rows, count=1000, holdout=100, rng=random.Random(42))
    assert len(holdout) == 100
    assert len(train) == 679
    assert not ({r["id"] for r in train} & {r["id"] for r in holdout})

    small = [{"id": f"lora{i:04d}"} for i in range(15)]
    s_train, s_holdout = mod.split_train_holdout(small, count=1000, holdout=100, rng=random.Random(42))
    assert len(s_holdout) == 3
    assert len(s_train) == 12

    full = [{"id": f"lora{i:04d}"} for i in range(1100)]
    f_train, f_holdout = mod.split_train_holdout(full, count=1000, holdout=100, rng=random.Random(42))
    assert len(f_train) == 1000
    assert len(f_holdout) == 100


def test_build_lora_filter_clean_drops_eval_dups_excluded_and_self_dups():
    mod = load_module("buildLoraData", EVAL_DIR / "buildLoraData.py")
    known = ["Hạn nộp học bổng Chevening năm 2027 là khi nào"]
    excluded = {"excluded-id"}
    rows = [
        {
            "id": "ok1",
            "scholarshipIds": ["s1"],
            "turns": [{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"}],
            "followUp": "còn hạn ko",
            "rewrittenVi": "Học bổng Fulbright Việt Nam còn hạn nộp hồ sơ không?",
        },
        {
            "id": "dupEval",
            "scholarshipIds": ["s2"],
            "turns": [{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"}],
            "followUp": "hạn nộp thế nào",
            "rewrittenVi": "Hạn nộp học bổng Chevening năm 2027 là khi nào?",
        },
        {
            "id": "excl",
            "scholarshipIds": ["excluded-id"],
            "turns": [{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"}],
            "followUp": "yêu cầu ielts mấy",
            "rewrittenVi": "Học bổng DAAD yêu cầu điểm IELTS bao nhiêu?",
        },
        {
            "id": "dupSelf",
            "scholarshipIds": ["s3"],
            "turns": [{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"}],
            "followUp": "con han nop k",
            "rewrittenVi": "Học bổng Fulbright Việt Nam còn hạn nộp hồ sơ không?",
        },
    ]
    clean, stats = mod.filter_clean(rows, known, excluded)
    assert [r["id"] for r in clean] == ["ok1"]
    assert stats["droppedIds"] == {
        "excludedScholarship": ["excl"],
        "nearDupEval": ["dupEval"],
        "nearDupSelf": ["dupSelf"],
    }


def test_lora_review_keeps_unclicked_and_computes_wrong_rate():
    mod = load_module("loraReviewPage", EVAL_DIR / "loraReviewPage.py")
    items = [
        {"id": "1", "rewrittenVi": "Câu 1"},
        {"id": "2", "rewrittenVi": "Câu 2"},
        {"id": "3", "rewrittenVi": "Câu 3"},
        {"id": "4", "rewrittenVi": "Câu 4"},
    ]
    verdicts = {
        "1": {"id": "1", "verdict": mod.VERDICTS[0], "note": ""},
        "2": {"id": "2", "verdict": "", "note": ""},
        "3": {"id": "3", "verdict": mod.VERDICTS[1], "note": "Câu 3 đã sửa"},
        "4": {"id": "4", "verdict": mod.VERDICTS[2], "note": ""},
    }
    kept, unresolved = mod.apply_verdicts(items, verdicts)
    assert [(x["id"], x["rewrittenVi"]) for x in kept] == [
        ("1", "Câu 1"),
        ("2", "Câu 2"),
        ("3", "Câu 3 đã sửa"),
    ]
    assert unresolved == []
    rate, wrong, pressed = mod.wrong_rate(verdicts)
    assert (wrong, pressed) == (1, 3)
    assert rate == pytest.approx(1 / 3)


def test_ablate_rewrite_summarize_options_and_dry_run_naming(tmp_path):
    mod = load_module("ablateRewrite", EVAL_DIR / "ablateRewrite.py")
    body_off = mod.ollama_chat_body("qwen3.5-2b:q4_k_m", [{"role": "user", "content": "x"}], False)
    assert body_off["think"] is False and body_off["stream"] is False
    body_on = mod.ollama_chat_body("qwen3.5-2b:q4_k_m", [{"role": "user", "content": "x"}], True)
    assert body_on["think"] is True
    assert mod.default_run_name("devV2", 3, "") == "ablateRewritedevV2DryRun3"
    assert mod.default_run_name("devV2", 0, "") == "ablateRewritedevV2"
    assert mod.default_run_name("devV2", 3, "customRun") == "customRun"

    # Kiểm chứng summarize không lỗi KeyError('recall20') và tính đúng hit5 / mrr10 / recall5
    store = RunStore(tmp_path / "dry")
    doc_hit = Doc(
        id="c1",
        title="S1",
        url="https://a",
        updatedAt="2026-12-23",
        kind="scholarship",
        text="t1",
        scholarshipId="s1",
    )
    doc_miss = Doc(
        id="c2",
        title="S2",
        url="https://b",
        updatedAt="2026-12-23",
        kind="scholarship",
        text="t2",
        scholarshipId="s2",
    )
    store.write_json("corpus.json", {"c1": doc_hit.model_dump(), "c2": doc_miss.model_dump()})
    store.append("retrieve_qwenLora", {"id": "v1", "sqlDocs": [], "candidates": ["c2", "c1"], "facts": {}})
    store.append("textOnly_qwenLora", {"id": "v1", "candidates": ["c1", "c2"]})
    items = [{"id": "v1", "scholarshipIds": ["s1"], "ignoreIds": []}]

    full_rows = mod.score_branch("qwenLora", items, store, rerank_on=False)
    text_rows = mod.score_text_only("qwenLora", items, store)
    assert mod.summarize(full_rows)["all"] == {"n": 1, "hit5": 1.0, "mrr10": 0.5, "recall5": 1.0}
    assert mod.summarize(text_rows)["all"] == {"n": 1, "hit5": 1.0, "mrr10": 1.0, "recall5": 1.0}

    # Kiểm chứng bản khóa lockTestV2.json + cắt --limit cho dry-run + chặn mock/v1 + nạp understand đã khóa
    dev_3 = mod.load_items("devV2", None, limit=3)
    assert len(dev_3) == 3
    assert len(mod.load_items("testV2", EVAL_DIR / "lockTestV2.json")) == 30

    from chatbot.config.settings import Settings

    with pytest.raises(SystemExit, match="CHATBOT_MODE"):
        mod.validate_live_v2(Settings(mode="mock", data_version="v2"))
    with pytest.raises(SystemExit, match="DATA_VERSION"):
        mod.validate_live_v2(Settings(mode="live", data_version=""))
    mod.validate_live_v2(Settings(mode="live", data_version="v2"))

    seeded = mod.load_seeded_understand(EVAL_DIR / "results" / "devV2Final2" / "understand.jsonl", dev_3)
    assert all(item["id"] in seeded for item in dev_3)


def test_lora_notebook_and_gitignore_safety():
    nb = json.loads((CHATBOT_ROOT / "notebooks" / "loraRewriteTrain.ipynb").read_text(encoding="utf-8"))
    sources = "\n".join(
        "".join(cell["source"]) if isinstance(cell["source"], list) else cell["source"]
        for cell in nb["cells"]
    )
    assert "dtype=torch.bfloat16" not in sources
    assert "dtype=None" in sources
    assert "is_bfloat16_supported" in sources
    assert "assert len(holdout_rows) > 0" in sources
    assert "!wget -q" not in sources
    assert "PROMPT_REF" in sources

    gitignore = (CHATBOT_ROOT / ".gitignore").read_text(encoding="utf-8")
    for pattern in ("eval/loraTrain*.jsonl", "eval/loraHoldout*.jsonl", "eval/loraGenerate.log.json"):
        assert pattern in gitignore
