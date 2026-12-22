import argparse

from chatbot import factory
from chatbot.config.settings import get_settings
from chatbot.db.migrate import migration_files, run_migrations


def run(args: argparse.Namespace) -> None:
    # Cả lượt chạy là một giao dịch: lỗi giữa chừng thì không để lại nửa schema
    # Luôn chạy trên schema chung: bảng của bản dữ liệu riêng do loadV2 chép khuôn từ đây
    settings = get_settings().model_copy(update={"data_version": ""})
    with factory.connect_postgres(settings) as connection:
        applied = run_migrations(connection, migration_files())
    print(f"Đã chạy {len(applied)} migration: {', '.join(applied)}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("migrate", help="tạo bảng Postgres local (idempotent)")
    parser.set_defaults(handler=run)
