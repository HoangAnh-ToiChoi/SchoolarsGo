import argparse
from pathlib import Path

from chatbot import factory
from chatbot.cli.paths import SCHOLARSHIPS
from chatbot.config.settings import get_settings
from chatbot.data.export_reader import read_rows
from chatbot.data.sync_db import sync_rows


def run(args: argparse.Namespace) -> None:
    rows = read_rows(args.input)
    # Một giao dịch: lỗi giữa chừng thì không để lại nửa bản chép
    with factory.connect_postgres(get_settings()) as connection, connection.cursor() as cursor:
        count = sync_rows(cursor, rows)
    print(f"Đã chép {count} học bổng vào Postgres local")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("syncDb", help="chép scholarships.jsonl vào bảng scholarships (upsert)")
    parser.add_argument("--input", type=Path, default=SCHOLARSHIPS)
    parser.set_defaults(handler=run)
