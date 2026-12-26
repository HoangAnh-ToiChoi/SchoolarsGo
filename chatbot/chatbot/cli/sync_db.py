import argparse
from pathlib import Path

from chatbot import factory
from chatbot.cli.paths import CHUNKS, REPORT, SCHOLARSHIPS, VECTORS
from chatbot.config.settings import Settings, get_settings, require
from chatbot.data.changes_client import ChangesClient, SyncError
from chatbot.data.export_reader import read_rows
from chatbot.data.sync_api import IndexPaths, PostgresStore, pull_changes, refresh_index
from chatbot.data.sync_db import sync_rows


def refuse_enriched(settings: Settings) -> None:
    """Kéo từ Express sẽ ghi đè giá trị đã duyệt của bản làm giàu: bản đó dựng lại bằng buildV2 + loadV2."""
    if settings.data_version:
        raise SystemExit(f"Bản {settings.data_version} không cập nhật từ Express")


def run(args: argparse.Namespace) -> None:
    refuse_enriched(get_settings())
    if args.source == "api":
        run_api(args)
        return
    rows = read_rows(args.input)
    # Một giao dịch: lỗi giữa chừng thì không để lại nửa bản chép
    with factory.connect_postgres(get_settings()) as connection, connection.cursor() as cursor:
        count = sync_rows(cursor, rows)
    print(f"Đã chép {count} học bổng vào Postgres local")


def run_api(args: argparse.Namespace) -> None:
    settings = get_settings()
    try:
        client = ChangesClient(require(settings.express_url, "EXPRESS_URL"), settings.internal_key)
        try:
            with factory.connect_postgres(settings) as connection:
                pulled = pull_changes(client, PostgresStore(connection), args.input, full=args.full)
        finally:
            client.close()
    except SyncError as error:
        raise SystemExit(f"Đồng bộ dừng, mốc giữ ở trang cuối đã xong: {error}") from error
    print(f"{pulled.pages} trang, {pulled.changed} học bổng thay đổi, bỏ qua {pulled.skipped} item hỏng")
    if pulled.absent:
        print(f"Gỡ {len(pulled.absent)} học bổng đã bị xóa ở Express")
    # Chỉ nạp bge-m3 khi có --encode
    encoder = factory.make_encoder(settings) if args.encode else None
    paths = IndexPaths(chunks=CHUNKS, report=REPORT, vectors=VECTORS, handbook=args.handbook)
    result = refresh_index(pulled, factory.make_qdrant(settings), paths, encoder)
    print(f"{len(result.chunks)} chunk, gỡ khỏi Qdrant {len(result.removed)} học bổng đóng / xóa / loại")
    if result.encoded is not None:
        print(f"Đã encode {result.encoded} chunk mới / đổi và nạp lại Qdrant")
    elif result.pending:
        print(f"{len(result.pending)} chunk cần encode: chạy lại với --encode khi máy rảnh")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("syncDb", help="chép học bổng vào bảng scholarships (upsert)")
    parser.add_argument("--source", choices=["file", "api"], default="file")
    # file: JSONL export; api: bản chép JSONL được cập nhật theo từng trang (nguồn của prepare)
    parser.add_argument("--input", type=Path, default=SCHOLARSHIPS)
    parser.add_argument("--full", action="store_true", help="api: kéo từ đầu và gỡ học bổng đã bị xóa")
    parser.add_argument("--encode", action="store_true", help="api: encode chunk đổi + nạp Qdrant (máy rảnh)")
    parser.add_argument("--handbook", type=Path, default=Path("handbook"))
    parser.set_defaults(handler=run)
