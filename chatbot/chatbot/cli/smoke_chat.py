"""A7: chạy câu thử qua đồ thị live (không qua HTTP).

In ý định, nguồn, độ trễ từng bước; ghi JSON vào .data/.
"""

import argparse
import asyncio
import json
import os
from datetime import datetime
from pathlib import Path

from chatbot import factory
from chatbot.cli.paths import DATA_DIR
from chatbot.config.settings import get_settings
from chatbot.data.queries import read_query_lines
from chatbot.graph.build import build_graph, stream_events
from chatbot.graph.chat_queue import ChatQueue
from chatbot.schemas.chat import ChatRequest, SourceRef, Turn
from chatbot.spike import probes
from chatbot.telemetry.metrics import start_turn

# Câu nối tiếp: hỏi tiếp sau câu trước trong cùng chuỗi, lịch sử là câu trả lời thật vừa sinh
FOLLOW_UPS = (
    ("học bổng thạc sĩ ở Thụy Điển", "hạn nộp của học bổng đầu tiên là khi nào?"),
    ("học bổng tiến sĩ ở Anh", "cái đó cần IELTS bao nhiêu?"),
    ("Australia Research Training Program là gì", "còn điều kiện để nộp thì sao?"),
)


async def run_turn(graph, queue: ChatQueue, request: ChatRequest) -> dict:
    metrics = start_turn()
    ticket = queue.join()
    answer, sources, intent = [], [], None
    try:
        async for item in stream_events(graph, request, queue, ticket):
            metrics.observe(item)
            if item["event"] == "token":
                answer.append(item["data"])
            elif item["event"] == "sources":
                sources = item["data"]
            elif item["event"] == "done":
                intent = item["data"].get("intent")
    finally:
        await queue.leave(ticket)
        metrics.finish()
    return {
        "question": request.message,
        "history": len(request.history),
        "intent": intent,
        "sources": [source["title"] for source in sources],
        "sourceRefs": [SourceRef(title=s["title"], scholarshipId=s.get("scholarshipId")) for s in sources],
        "answer": "".join(answer),
        "latencyMs": metrics.latency_ms,
        "tokensIn": metrics.tokens_in,
        "tokensOut": metrics.tokens_out,
        "toolCalls": metrics.tool_calls,
        "pythonMb": probes.footprint_mb(os.getpid()),
    }


async def run_all(graph, questions: list[str]) -> list[dict]:
    queue = ChatQueue(max_waiting=3)
    rows = [await run_turn(graph, queue, ChatRequest(message=question)) for question in questions]
    for row in rows:
        row.pop("sourceRefs")
    for first, second in FOLLOW_UPS:
        opener = await run_turn(graph, queue, ChatRequest(message=first))
        answer = Turn(role="assistant", content=opener["answer"][:3000], sources=opener.pop("sourceRefs"))
        history = [Turn(role="user", content=first), answer]
        follow_up = await run_turn(graph, queue, ChatRequest(message=second, history=history))
        follow_up.pop("sourceRefs")
        rows.append(follow_up)
    return rows


def print_row(number: int, row: dict) -> None:
    latency = " · ".join(f"{name} {ms:.0f}" for name, ms in row["latencyMs"].items())
    print(f"\n{number}. [{row['intent']}] {row['question']}  (lịch sử {row['history']} tin)")
    print(f"   ms: {latency} · token {row['tokensIn']}/{row['tokensOut']} · tool {row['toolCalls']}")
    print(f"   nguồn: {'; '.join(row['sources'][:3]) or '—'}")
    print(f"   trả lời: {row['answer'][:160].replace(chr(10), ' ')}")


def run(args: argparse.Namespace) -> None:
    settings = get_settings()
    graph = build_graph(factory.make_chat_deps(settings))
    rows = asyncio.run(run_all(graph, read_query_lines(args.queries)))
    for number, row in enumerate(rows, start=1):
        print_row(number, row)
    ollama = [value for pid in probes.ollama_pids() if (value := probes.footprint_mb(pid))]
    meta = {
        "model": settings.llm_model,
        "rerank": settings.rerank,
        "ollamaMb": sum(ollama) if ollama else None,
    }
    out = args.out_dir / f"smokeChat-{datetime.now():%Y%m%d-%H%M%S}.json"
    out.write_text(json.dumps({**meta, "rows": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    python_mb, ollama_mb = rows[-1]["pythonMb"] or 0, meta["ollamaMb"] or 0
    print(f"\nRAM Python cuối {python_mb:.0f} MB · Ollama {ollama_mb:.0f} MB → {out}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser(
        "smokeChat", help="A7: chạy câu thử qua đồ thị live, in ý định / nguồn / độ trễ"
    )
    parser.add_argument("--queries", type=Path, default=Path("eval/smokeQueries.txt"))
    parser.add_argument("--out-dir", type=Path, default=DATA_DIR)
    parser.set_defaults(handler=run)
