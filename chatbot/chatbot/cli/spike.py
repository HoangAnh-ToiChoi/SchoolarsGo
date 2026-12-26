import argparse
import asyncio
import os
import time
from datetime import datetime
from pathlib import Path

from chatbot import factory
from chatbot.cli.paths import DATA_DIR
from chatbot.config.settings import Settings, get_settings
from chatbot.data.queries import read_query_lines
from chatbot.retrieval.encoder import Encoder
from chatbot.spike import probes
from chatbot.spike.memory import MemorySampler
from chatbot.spike.report import build_report, format_table, write_json, write_turns_csv
from chatbot.spike.run import SpikeConfig, encode_timings, run_model
from chatbot.spike.stats import summarize


def load_encoder(settings: Settings, device: str) -> tuple[Encoder, dict]:
    """bge-m3 trên MPS fp16; lỗi thì về CPU fp32. Ghi thời gian nạp và RAM Python tăng thêm."""
    before = probes.footprint_mb(os.getpid())
    started = time.perf_counter()
    try:
        encoder = factory.make_encoder(settings.model_copy(update={"encode_device": device}))
    except Exception as error:  # MPS không có / thiếu bộ nhớ: phương án dự phòng là CPU
        print(f"Không nạp được bge-m3 trên {device} ({error}); chuyển sang cpu")
        device = "cpu"
        encoder = factory.make_encoder(settings.model_copy(update={"encode_device": device}))
    encoder.encode(["khởi động"])
    after = probes.footprint_mb(os.getpid())
    growth = after - before if before is not None and after is not None else None
    meta = {
        "encoder": encoder.name,
        "device": device,
        "loadS": time.perf_counter() - started,
        "pythonBeforeMb": before,
        "pythonAfterMb": after,
        "pythonGrowthMb": growth,
    }
    return encoder, meta


async def _run_models(settings: Settings, encoder: Encoder, config: SpikeConfig, models: list[str], sampler):
    qdrant = factory.make_qdrant(settings)
    runs = []
    for model in models:
        print(
            f"\n--- {model}: {config.rounds} vòng × {len(config.queries)} câu (bỏ {config.warmup} vòng đầu)"
        )
        runs.append(
            await run_model(factory.make_spike_chat(settings, model), encoder, qdrant, config, sampler)
        )
    return runs


def run(args: argparse.Namespace) -> None:
    settings = get_settings()
    queries = read_query_lines(args.queries)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    out = args.out_dir / f"spike-{stamp}"
    models = [model for model in (args.models or settings.llm_model).split(",") if model]
    if not models and not args.encode_only:
        raise SystemExit("Thiếu model: --models a,b hoặc LLM_MODEL")
    with MemorySampler(Path(f"{out}-memory.csv")) as sampler:
        sampler.phase = "encoder"
        encoder, encoder_meta = load_encoder(settings, args.device)
        encode = summarize(encode_timings(encoder, queries, args.rounds))
        print(
            f"Encode 1 câu ({encoder_meta['device']}): p50 {encode['p50']:.3f} s, p95 {encode['p95']:.3f} s;"
            f" nạp {encoder_meta['loadS']:.1f} s, RAM Python +{encoder_meta['pythonGrowthMb'] or 0:.0f} MB"
        )
        config = SpikeConfig(queries, args.rounds, args.warmup, args.pairs)
        runs = (
            [] if args.encode_only else asyncio.run(_run_models(settings, encoder, config, models, sampler))
        )
    meta = {
        "startedAt": stamp,
        "mode": settings.mode,
        "ollamaEnv": probes.ollama_env(),
        "config": {
            "rounds": args.rounds,
            "warmup": args.warmup,
            "pairs": args.pairs,
            "queries": len(queries),
        },
        "encoderLoad": encoder_meta,
        "encodeOneS": encode,
    }
    report = build_report(runs, sampler.rows, meta)
    write_json(report, Path(f"{out}.json"))
    write_turns_csv(runs, Path(f"{out}-turns.csv"))
    print(format_table(report))
    print(f"\nĐã ghi {out}.json, {out}-turns.csv, {out}-memory.csv")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("spike", help="spike T9: đo RAM, độ trễ một lượt chat thật trên laptop")
    parser.add_argument("--models", help="danh sách model Ollama, cách nhau dấu phẩy (mặc định LLM_MODEL)")
    parser.add_argument("--queries", type=Path, default=Path("eval/smokeQueries.txt"))
    parser.add_argument("--rounds", type=int, default=3, help="số vòng mỗi model, kể cả vòng khởi động")
    parser.add_argument("--warmup", type=int, default=1, help="số vòng đầu bỏ khỏi số đo")
    parser.add_argument("--pairs", type=int, default=3, help="số cặp yêu cầu song song mỗi model")
    parser.add_argument("--device", default="mps", help="thiết bị encode: mps (mặc định) hoặc cpu")
    parser.add_argument("--encode-only", action="store_true", help="chỉ đo nạp + encode bge-m3")
    parser.add_argument("--out-dir", type=Path, default=DATA_DIR)
    parser.set_defaults(handler=run)
