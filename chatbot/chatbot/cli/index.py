import argparse
from pathlib import Path

from chatbot import factory
from chatbot.cli.paths import CHUNKS, REPORT, VECTORS
from chatbot.config.settings import get_settings
from chatbot.data.load import load_index
from chatbot.data.prepare import read_chunks
from chatbot.retrieval.qdrant_store import COLLECTION, search_many


def load(args: argparse.Namespace) -> None:
    client = factory.make_qdrant(get_settings())
    count = load_index(client, read_chunks(args.chunks), args.vectors, args.report, args.collection)
    print(f"Đã nạp {count} chunk vào Qdrant, collection {args.collection}")


def search(args: argparse.Namespace) -> None:
    settings = get_settings()
    queries = factory.make_encoder(settings).encode(args.queries)
    filters = {"country": args.country, "degree": args.degree, "kind": args.kind}
    for rank, chunk in enumerate(search_many(factory.make_qdrant(settings), queries, filters, args.limit), 1):
        print(f"{rank}. {chunk.chunkId}\n   {chunk.text.splitlines()[0]}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("load", help="nạp chunk + vector vào Qdrant")
    parser.add_argument("--chunks", type=Path, default=CHUNKS)
    parser.add_argument("--vectors", type=Path, default=VECTORS)
    parser.add_argument("--report", type=Path, default=REPORT)
    parser.add_argument(
        "--collection", default=COLLECTION, help="tên khác để nạp bản thử, không đụng bản đang chạy"
    )
    parser.set_defaults(handler=load)
    parser = commands.add_parser("search", help="truy vấn thử hybrid; nhiều câu thì gộp RRF")
    parser.add_argument("queries", nargs="+")
    parser.add_argument("--country")
    parser.add_argument("--degree")
    parser.add_argument("--kind")
    parser.add_argument("--limit", type=int, default=5)
    parser.set_defaults(handler=search)
