import argparse
from pathlib import Path

from chatbot import factory
from chatbot.cli.paths import CHUNKS, VECTORS
from chatbot.config.settings import get_settings
from chatbot.data.prepare import read_chunks
from chatbot.data.vectors import compare_vectors, encode_chunks, read_vectors


def run(args: argparse.Namespace) -> None:
    chunks = read_chunks(args.chunks)
    encoder = factory.make_encoder(get_settings())
    count = encode_chunks(chunks, encoder, args.out, on_batch=lambda done, total: print(f"{done}/{total}"))
    print(f"Đã encode {count}/{len(chunks)} chunk bằng {encoder.name} → {args.out}")


def compare(args: argparse.Namespace) -> None:
    count, worst = compare_vectors(read_vectors(args.a), read_vectors(args.b))
    verdict = "đạt" if worst < 1e-3 else "KHÔNG đạt"
    print(f"{count} chunk chung, lệch lớn nhất 1 - cosine = {worst:.2e} ({verdict})")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("encode", help="chunks.parquet → vectors.parquet (chạy tiếp được)")
    parser.add_argument("--chunks", type=Path, default=CHUNKS)
    parser.add_argument("--out", type=Path, default=VECTORS)
    parser.set_defaults(handler=run)
    parser = commands.add_parser("compare", help="so vector hai lần encode (laptop vs Colab)")
    parser.add_argument("a", type=Path)
    parser.add_argument("b", type=Path)
    parser.set_defaults(handler=compare)
