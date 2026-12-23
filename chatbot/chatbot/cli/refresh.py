import argparse
from datetime import UTC, datetime
from pathlib import Path

from chatbot import factory
from chatbot.cli.paths import CHUNKS, DATA_DIR, REPORT, SCHOLARSHIPS, VECTORS
from chatbot.cli.sync_db import refuse_enriched
from chatbot.config.settings import get_settings, require
from chatbot.data.changes_client import ChangesClient
from chatbot.data.open_filter import vn_today
from chatbot.data.refresh import (
    RefreshLocked,
    RunSummary,
    chat_is_busy,
    is_full_day,
    record_run,
    refresh_lock,
)
from chatbot.data.sync_api import IndexPaths, PostgresStore, pull_changes, refresh_index
from chatbot.telemetry.samples import purge_samples

LOCK = DATA_DIR / "refresh.lock"


def run(args: argparse.Namespace) -> None:
    settings = get_settings()
    refuse_enriched(settings)
    summary = RunSummary(started_at=datetime.now(UTC), full_pull=is_full_day(vn_today(), args.full))
    try:
        with refresh_lock(LOCK), factory.connect_postgres(settings) as connection:
            try:
                refresh_once(args, settings, connection, summary)
            except Exception as error:
                # Lượt hỏng vẫn để lại dấu vết trên Grafana; mốc đồng bộ đã giữ ở trang cuối xong
                summary.error_code = type(error).__name__
                raise
            finally:
                record_run(connection, summary)
    except RefreshLocked as error:
        raise SystemExit(str(error)) from error
    print(
        f"refresh {'trọn' if summary.full_pull else 'tăng dần'}: {summary.changed} học bổng đổi, "
        f"gỡ {summary.removed}, {summary.chunks} chunk, encode {summary.encoded}"
    )


def refresh_once(args: argparse.Namespace, settings, connection, summary: RunSummary) -> None:
    client = ChangesClient(require(settings.express_url, "EXPRESS_URL"), settings.internal_key)
    try:
        pulled = pull_changes(client, PostgresStore(connection), SCHOLARSHIPS, full=summary.full_pull)
    finally:
        client.close()
    summary.changed = pulled.changed
    # Vừa có người chat thì hoãn encode tới lượt sau: chỉ gỡ học bổng đóng / xóa, không nạp bge-m3 thứ hai
    encode = not args.no_encode and not chat_is_busy(connection)
    encoder = factory.make_encoder(settings) if encode else None
    paths = IndexPaths(chunks=CHUNKS, report=REPORT, vectors=VECTORS, handbook=args.handbook)
    result = refresh_index(pulled, factory.make_qdrant(settings), paths, encoder)
    summary.removed = len(result.removed)
    summary.chunks = len(result.chunks)
    summary.encoded = result.encoded or 0
    purged = purge_samples(connection)
    if purged:
        print(f"Đã xóa {purged} câu hỏi mẫu quá hạn lưu")
    if result.pending:
        print(f"{len(result.pending)} chunk chờ encode (máy đang có người chat hoặc --no-encode)")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("refresh", help="cập nhật index định kỳ (lịch launchd)")
    parser.add_argument("--full", action="store_true", help="kéo trọn dù không phải Chủ nhật")
    parser.add_argument("--no-encode", action="store_true", help="chỉ đồng bộ + gỡ, không nạp bge-m3")
    parser.add_argument("--handbook", type=Path, default=Path("handbook"))
    parser.set_defaults(handler=run)
