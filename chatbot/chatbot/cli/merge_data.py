import argparse
import json
from collections import Counter
from pathlib import Path

from chatbot.enrich.merge import merge_records, normalize_record


def read_records(path: Path) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, list):
        return data
    for key in ("records", "scholarships", "items"):
        if isinstance(data.get(key), list):
            return data[key]
    raise SystemExit(f"{path}: không tìm thấy danh sách bản ghi")


def run(args: argparse.Namespace) -> None:
    records = []
    for source_type, paths in (("official", args.official), ("aggregator", args.aggregator)):
        for path in paths:
            records += [normalize_record(raw, source_type) for raw in read_records(path)]
    merged = merge_records(records)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(merged, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    statuses = Counter(item["reviewStatus"] for item in merged)
    issues = sum(bool(item["issues"]) for item in merged)
    print(f"{len(records)} bản ghi vào, {len(merged)} học bổng sau gộp, {issues} bản có lỗi định dạng")
    print(f"Trạng thái duyệt: {dict(statuses)}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("mergeData", help="chuẩn hóa + gộp trùng + metadata nhiều nguồn học bổng")
    parser.add_argument(
        "--official", type=Path, nargs="*", default=[], help="file JSON lấy từ trang chính thức"
    )
    parser.add_argument("--aggregator", type=Path, nargs="*", default=[], help="file JSON từ trang tổng hợp")
    parser.add_argument("--out", type=Path, default=Path(".data/merged.json"))
    parser.set_defaults(handler=run)
