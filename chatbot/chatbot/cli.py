import argparse
import os
from pathlib import Path

import psycopg
import uvicorn
from huggingface_hub import HfApi, snapshot_download
from qdrant_client import QdrantClient

from chatbot.config import data_mode, database_url
from chatbot.data.load import load_index
from chatbot.data.open_filter import vn_today
from chatbot.data.prepare import prepare, read_chunks, read_rows, write_chunks, write_report
from chatbot.data.vectors import compare_vectors, encode_chunks, read_vectors
from chatbot.migrate import migration_files, run_migrations
from chatbot.retrieval.encoder import BgeM3Encoder, Encoder, MockEncoder
from chatbot.retrieval.qdrant_store import hybrid_search


def serve(args: argparse.Namespace) -> None:
    # Chỉ nghe 127.0.0.1: ra Internet qua ngrok, không mở cổng trên mạng LAN
    uvicorn.run(
        "chatbot.main:create_app_from_env",
        factory=True,
        host="127.0.0.1",
        port=args.port,
        limit_concurrency=20,
        timeout_keep_alive=5,
    )


def migrate(args: argparse.Namespace) -> None:
    # Cả lượt chạy là một giao dịch: lỗi giữa chừng thì không để lại nửa schema
    with psycopg.connect(database_url()) as connection:
        applied = run_migrations(connection, migration_files())
    print(f"Đã chạy {len(applied)} migration: {', '.join(applied)}")


def prepare_data(args: argparse.Namespace) -> None:
    chunks, report = prepare(read_rows(args.input), args.handbook, vn_today())
    write_chunks(args.out / "chunks.parquet", chunks)
    write_report(args.out / "prepare.report.json", report)
    print(f"{report.indexed}/{report.total} học bổng, {report.chunks} chunk → {args.out}")


def make_encoder(mode: str) -> Encoder:
    # Một chỗ chọn encoder theo CHATBOT_MODE: mock không tải model (CI, máy chưa có bge-m3)
    return MockEncoder() if mode == "mock" else BgeM3Encoder(device=os.environ.get("ENCODE_DEVICE"))


def qdrant_client() -> QdrantClient:
    return QdrantClient(url=os.environ.get("QDRANT_URL", "http://127.0.0.1:6333"))


def encode(args: argparse.Namespace) -> None:
    chunks = read_chunks(args.chunks)
    encoder = make_encoder(data_mode())
    count = encode_chunks(chunks, encoder, args.out, on_batch=lambda done, total: print(f"{done}/{total}"))
    print(f"Đã encode {count}/{len(chunks)} chunk bằng {encoder.name} → {args.out}")


def load(args: argparse.Namespace) -> None:
    count = load_index(qdrant_client(), read_chunks(args.chunks), args.vectors, args.report)
    print(f"Đã nạp {count} chunk vào Qdrant")


def search(args: argparse.Namespace) -> None:
    query = make_encoder(data_mode()).encode([args.query])[0]
    filters = {"country": args.country, "degree": args.degree, "kind": args.kind}
    for rank, chunk in enumerate(hybrid_search(qdrant_client(), query, filters, args.limit), start=1):
        print(f"{rank}. {chunk.chunkId}\n   {chunk.text.splitlines()[0]}")


def hub(args: argparse.Namespace) -> None:
    # Dataset riêng tư trao đổi parquet laptop ↔ Colab; token đọc từ HF_TOKEN (Colab Secrets / .env)
    repo = os.environ["HF_DATASET_REPO"]
    if args.action == "push":
        patterns = ["*.parquet", "*.json"]
        HfApi().upload_folder(
            repo_id=repo, repo_type="dataset", folder_path=args.dir, allow_patterns=patterns
        )
    else:
        snapshot_download(repo_id=repo, repo_type="dataset", local_dir=args.dir, revision=args.revision)
    print(f"hub {args.action}: {repo} ↔ {args.dir}")


def compare(args: argparse.Namespace) -> None:
    count, worst = compare_vectors(read_vectors(args.a), read_vectors(args.b))
    verdict = "đạt" if worst < 1e-3 else "KHÔNG đạt"
    print(f"{count} chunk chung, lệch lớn nhất 1 - cosine = {worst:.2e} ({verdict})")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m chatbot.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    serve_parser = commands.add_parser("serve", help="chạy API (GET /health, POST /v1/chat)")
    serve_parser.add_argument("--port", type=int, default=8002)
    serve_parser.set_defaults(handler=serve)
    migrate_parser = commands.add_parser("migrate", help="tạo bảng Postgres local (idempotent)")
    migrate_parser.set_defaults(handler=migrate)
    prepare_parser = commands.add_parser("prepare", help="JSONL học bổng + cẩm nang → chunks.parquet")
    prepare_parser.add_argument("--in", dest="input", type=Path, required=True)
    prepare_parser.add_argument("--handbook", type=Path, default=Path("handbook"))
    prepare_parser.add_argument("--out", type=Path, default=Path(".data"))
    prepare_parser.set_defaults(handler=prepare_data)
    encode_parser = commands.add_parser("encode", help="chunks.parquet → vectors.parquet (chạy tiếp được)")
    encode_parser.add_argument("--chunks", type=Path, default=Path(".data/chunks.parquet"))
    encode_parser.add_argument("--out", type=Path, default=Path(".data/vectors.parquet"))
    encode_parser.set_defaults(handler=encode)
    load_parser = commands.add_parser("load", help="nạp chunk + vector vào Qdrant")
    load_parser.add_argument("--chunks", type=Path, default=Path(".data/chunks.parquet"))
    load_parser.add_argument("--vectors", type=Path, default=Path(".data/vectors.parquet"))
    load_parser.add_argument("--report", type=Path, default=Path(".data/prepare.report.json"))
    load_parser.set_defaults(handler=load)
    search_parser = commands.add_parser("search", help="truy vấn thử hybrid trên Qdrant")
    search_parser.add_argument("query")
    search_parser.add_argument("--country")
    search_parser.add_argument("--degree")
    search_parser.add_argument("--kind")
    search_parser.add_argument("--limit", type=int, default=5)
    search_parser.set_defaults(handler=search)
    hub_parser = commands.add_parser("hub", help="đẩy / kéo thư mục dữ liệu với dataset HF riêng tư")
    hub_parser.add_argument("action", choices=["push", "pull"])
    hub_parser.add_argument("--dir", type=Path, default=Path(".data"))
    hub_parser.add_argument("--revision")
    hub_parser.set_defaults(handler=hub)
    compare_parser = commands.add_parser("compare", help="so vector hai lần encode (laptop vs Colab)")
    compare_parser.add_argument("a", type=Path)
    compare_parser.add_argument("b", type=Path)
    compare_parser.set_defaults(handler=compare)
    args = parser.parse_args(argv)
    args.handler(args)


if __name__ == "__main__":
    main()
