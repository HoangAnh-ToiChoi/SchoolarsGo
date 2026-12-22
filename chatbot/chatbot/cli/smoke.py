import argparse
from pathlib import Path

from chatbot import factory
from chatbot.cli.paths import DATA_DIR, VECTORS
from chatbot.config.settings import get_settings
from chatbot.data.queries import encode_queries, read_queries, read_query_lines
from chatbot.data.vectors import read_vectors
from chatbot.retrieval.qdrant_store import hybrid_search_scored

QUERIES = DATA_DIR / "queries.parquet"


def encode(args: argparse.Namespace) -> None:
    queries = read_query_lines(args.input)
    encode_queries(queries, factory.make_encoder(get_settings()), args.out)
    print(f"Đã encode {len(queries)} câu → {args.out}")


def search(args: argparse.Namespace) -> None:
    index_encoders = {row["encoder"] for row in read_vectors(args.vectors).values()}
    settings = get_settings()
    client, name = factory.make_qdrant(settings), settings.collection
    for number, (query, encoder, vector) in enumerate(read_queries(args.queries), start=1):
        # Câu hỏi và chỉ mục phải cùng encoder, cùng revision: lệch thì điểm vô nghĩa
        if encoder not in index_encoders:
            raise SystemExit(f"Câu hỏi encode bằng {encoder}, chỉ mục dùng {sorted(index_encoders)}")
        print(f"\n{number}. {query}")
        found = hybrid_search_scored(client, vector, limit=args.limit, name=name)
        for rank, (chunk, score) in enumerate(found, 1):
            block = chunk.chunkId.split("#")[-1]
            print(f"   {rank}. {score:.4f}  [{chunk.kind}/{block}] {chunk.title}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("encodeQueries", help="encode câu truy vấn thử (trên Colab)")
    parser.add_argument("--in", dest="input", type=Path, default=Path("eval/smokeQueries.txt"))
    parser.add_argument("--out", type=Path, default=QUERIES)
    parser.set_defaults(handler=encode)
    parser = commands.add_parser("smokeSearch", help="chạy các câu đã encode sẵn trên Qdrant, in top-k")
    parser.add_argument("--queries", type=Path, default=QUERIES)
    parser.add_argument("--vectors", type=Path, default=VECTORS)
    parser.add_argument("--limit", type=int, default=3)
    parser.set_defaults(handler=search)
