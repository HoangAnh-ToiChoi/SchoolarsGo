"""Lệnh `eval`: benchmark theo goldset (hit@5, MRR@10, faithfulness, từ chối, độ trễ). Xem README mục Eval."""

import argparse
import asyncio
import hashlib
import json
import logging
import subprocess
import sys
from pathlib import Path

from chatbot import factory
from chatbot.config.settings import Settings, get_settings
from chatbot.evaluation import score
from chatbot.evaluation.cost import cost_table
from chatbot.evaluation.judge import JUDGE_SYSTEM_PROMPT, JUDGE_VERSION
from chatbot.evaluation.loop import BLOCKED_EXIT, QUOTA_EXIT
from chatbot.evaluation.pipeline import EvalPipeline, make_judge_chat
from chatbot.evaluation.quota import PacedChat, QuotaExhausted, SpendBlocked
from chatbot.evaluation.report import render
from chatbot.evaluation.runner import available_variants
from chatbot.evaluation.stages import VARIANTS
from chatbot.evaluation.store import RunStore, read_jsonl
from chatbot.llm.client import TEMPERATURE
from chatbot.llm.prompt import ANSWER_SYSTEM_PROMPT
from chatbot.llm.understand_prompt import UNDERSTAND_SYSTEM_PROMPT
from chatbot.retrieval.encoder import BGE_M3_REVISION
from chatbot.retrieval.handbook import chunk_doc
from chatbot.retrieval.qdrant_store import chunk_of
from chatbot.retrieval.rerank import BGE_RERANKER_REVISION

STAGES = ("understand", "retrieve", "rerank", "generate", "judge")
GOLDSET = Path("eval/goldset.jsonl")
RESULTS = Path("eval/results")
CODE = Path(__file__).resolve().parents[1]
PIPELINE_PARTS = ("graph", "llm", "nodes", "retrieval", "schemas", "data")
# Khác họ với model trả lời (gpt-oss): thiết kế mục 10.5
JUDGE_MODEL = "qwen/qwen3.8-27b"


def digest(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:12]


def load_corpus(settings: Settings) -> dict:
    points, _ = factory.make_qdrant(settings).scroll(settings.collection, limit=10_000, with_payload=True)
    docs = [chunk_doc(chunk_of(point.payload)) for point in points]
    return {doc.id: doc.model_dump() for doc in sorted(docs, key=lambda doc: doc.id)}


def pipeline_hash() -> str:
    """Hash code pipeline chat: sửa giữa lượt thì eval dừng, không trộn số trước và sau khi sửa."""
    files = sorted(file for part in PIPELINE_PARTS for file in (CODE / part).rglob("*.py"))
    return digest("".join(file.read_text(encoding="utf-8") for file in files))


def run_config(args: argparse.Namespace, settings: Settings, corpus: dict) -> dict:
    commit = subprocess.run(
        ["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True, check=True
    )
    return {
        "commit": commit.stdout.strip(),
        "pipelineHash": pipeline_hash(),
        "system": args.system,
        "split": args.split,
        "raw": args.raw,
        "variant": args.variant,
        "goldsetHash": digest(args.goldset.read_text(encoding="utf-8")),
        "corpusHash": digest(json.dumps(corpus, sort_keys=True)),
        "corpusChunks": len(corpus),
        "dataVersion": settings.data_version or "v1",
        "encoderRevision": BGE_M3_REVISION,
        "rerankerRevision": BGE_RERANKER_REVISION,
        "llm": settings.llm_model,
        "temperature": TEMPERATURE,
        "reasoningEffort": settings.llm_reasoning_effort or "mặc định",
        "maxTokens": settings.llm_max_tokens,
        "promptHash": digest(UNDERSTAND_SYSTEM_PROMPT + ANSWER_SYSTEM_PROMPT),
        "judge": args.judge_model,
        "judgeVersion": JUDGE_VERSION,
        "judgePromptHash": digest(JUDGE_SYSTEM_PROMPT),
    }


async def run_stages(args: argparse.Namespace, pipeline: EvalPipeline, settings: Settings) -> None:
    # Một PacedChat cho cả understand lẫn generate: cùng model nên cùng hạn mức
    chat = None if args.raw else PacedChat(factory.make_chat_model(settings), args.reserve)
    if "understand" in args.stages:
        await pipeline.understand(chat)
    if "retrieve" in args.stages:
        await pipeline.retrieve()
    if "rerank" in args.stages:
        await pipeline.rerank()
    if chat and "generate" in args.stages:
        await pipeline.generate(chat)
    if chat and "judge" in args.stages:
        await pipeline.judge(make_judge_chat(settings, args.judge_model))


def load_items(args: argparse.Namespace) -> list[dict]:
    items = [item for item in read_jsonl(args.goldset) if item["split"] == args.split]
    if not all(item["reviewed"] for item in items):
        sys.exit("Goldset còn câu chưa duyệt (reviewed: false)")
    return items


def open_store(args: argparse.Namespace, settings: Settings) -> RunStore:
    store, corpus = RunStore(args.results / args.name), load_corpus(settings)
    store.open_run(run_config(args, settings, corpus))
    store.write_json("corpus.json", corpus)
    return store


def summarize(items: list[dict], store: RunStore, variant: str) -> dict:
    tables, rag_tables = {}, {}
    for name in available_variants(store) if store.rows("retrieve") else ():
        rows = score.retrieval_rows(items, store, name)
        tables[name] = score.retrieval_table(rows)
        rag_tables[name] = score.retrieval_table([row for row in rows if row["usedRag"]])
    rows = score.answer_rows(items, store, variant)
    return {
        "progress": {stage: [len(store.rows(stage)), len(items)] for stage in STAGES},
        "quotaDamaged": score.quota_damaged(store.rows("understand"), store.rows("generate")),
        "retrieval": tables,
        "retrievalRag": rag_tables,
        "answers": score.answer_table(rows),
        "answerRows": rows,
        "latency": score.latency_table(store, variant),
        "cost": cost_table(store),
    }


def run(args: argparse.Namespace) -> None:
    logging.basicConfig(level=logging.WARNING, format="%(asctime)s %(message)s")
    logging.getLogger("scholarsgo.eval").setLevel(logging.INFO)
    settings = get_settings()
    items, store = load_items(args), open_store(args, settings)
    pipeline = EvalPipeline(items, store, settings, args.variant, args.wait, args.limit)
    status = 0
    try:
        asyncio.run(run_stages(args, pipeline, settings))
    except QuotaExhausted as exc:
        print(f"Dừng: {exc}. Tiến độ đã lưu, chạy lại cùng lệnh để tiếp.", file=sys.stderr)
        status = QUOTA_EXIT
    except SpendBlocked as exc:
        print(f"Dừng: {exc}. Tiến độ đã lưu, nâng trần chi tiêu rồi chạy lại cùng lệnh.", file=sys.stderr)
        status = BLOCKED_EXIT
    summary = summarize(items, store, args.variant)
    store.write_json("summary.json", summary)
    text = render(args.name, summary)
    (store.folder / "report.md").write_text(text, encoding="utf-8")
    print(text)
    if status:
        sys.exit(status)


def add_run_options(parser: argparse.ArgumentParser, required: bool = True) -> None:
    parser.add_argument("--name", required=required, help="tên lượt = thư mục trong eval/results/")
    parser.add_argument("--split", choices=("dev", "test"), required=required)
    parser.add_argument(
        "--variant", choices=VARIANTS, default="none", help="cấu hình rerank dùng để sinh câu trả lời"
    )
    parser.add_argument("--reserve", type=int, default=0, help="số lượt Groq chừa cho người dùng chatbot")
    parser.add_argument("--judge-model", default=JUDGE_MODEL)
    parser.add_argument(
        "--system", choices=("rag", "rule"), default="rag", help="rule = chat cũ không LLM, tạo bằng evalRule"
    )
    parser.add_argument("--results", type=Path, default=RESULTS)
    parser.add_argument("--goldset", type=Path, default=GOLDSET, help="bộ câu hỏi, mặc định là bộ đã khóa")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser(
        "eval", help="benchmark theo eval/goldset.jsonl, chạy tiếp được khi hết hạn mức"
    )
    add_run_options(parser)
    parser.add_argument("--stages", nargs="+", choices=STAGES, default=STAGES)
    parser.add_argument("--raw", action="store_true", help="không gọi LLM: chỉ đo truy xuất bằng câu gốc")
    parser.add_argument("--wait", action="store_true", help="hết lượt trong ngày thì chờ hồi thay vì dừng")
    parser.add_argument("--limit", type=int, default=0, help="số câu tối đa mỗi giai đoạn gọi LLM (0 = hết)")
    parser.set_defaults(handler=run)
