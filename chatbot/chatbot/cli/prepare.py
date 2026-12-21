import argparse
from pathlib import Path

from chatbot.cli.paths import DATA_DIR
from chatbot.data.export_reader import read_rows
from chatbot.data.open_filter import vn_today
from chatbot.data.prepare import prepare, write_chunks, write_report


def run(args: argparse.Namespace) -> None:
    chunks, report = prepare(read_rows(args.input), args.handbook, vn_today())
    write_chunks(args.out / "chunks.parquet", chunks)
    write_report(args.out / "prepare.report.json", report)
    print(f"{report.indexed}/{report.total} học bổng, {report.chunks} chunk → {args.out}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("prepare", help="JSONL học bổng + cẩm nang → chunks.parquet")
    parser.add_argument("--in", dest="input", type=Path, required=True)
    parser.add_argument("--handbook", type=Path, default=Path("handbook"))
    parser.add_argument("--out", type=Path, default=DATA_DIR)
    parser.set_defaults(handler=run)
