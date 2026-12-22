"""Gộp học bổng đã làm sạch với nguồn mở rộng → chunk của index v2. Không đụng index đang phục vụ."""

import argparse
import json
from collections import Counter
from pathlib import Path

from chatbot.cli.crawl_pages import OUT
from chatbot.cli.paths import DATA_DIR
from chatbot.data.open_filter import vn_today
from chatbot.data.prepare import prepare, write_chunks, write_report
from chatbot.enrich.merge import merge_records, normalize_record
from chatbot.enrich.v2rows import finish_chunk, flatten, restore_links, to_row
from chatbot.schemas.data import ScholarshipRow


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def plain_row(row: dict) -> ScholarshipRow:
    return ScholarshipRow(**{name: row[name] for name in ScholarshipRow.model_fields if name in row})


def run(args: argparse.Namespace) -> None:
    version, today = read(args.version), vn_today()
    served = {point["payload"]["scholarshipId"] for point in version["points"]}
    old = {row["id"]: row for row in version["scholarships"] if row["id"] in served}
    approved, expansion = read(args.approved), read(args.expansion)
    texts = {record["scholarshipId"]: record["texts"] for record in expansion}
    raw = [flatten(record, old[record["scholarshipId"]]) for record in approved]
    # Học bổng mới chưa có giá trị nào được duyệt thì chưa có gì để trả lời
    fresh = [flatten(record, record) for record in expansion]
    raw += [record for record in fresh if record["reviewStatus"] != "pending"]
    records = merge_records([normalize_record(item, item["sourceType"]) for item in raw])
    sources = {item["scholarshipId"]: item for item in raw}
    shown = [restore_links(record, sources[record["scholarshipId"]]) for record in records]
    by_id = {record["scholarshipId"]: record for record in shown}
    rows = [to_row(record, old.get(key), texts.get(key, {}), today) for key, record in by_id.items()]
    # Học bổng chưa lấy được trang nào: giữ nguyên dữ liệu v1
    rows += [plain_row(row) for key, row in old.items() if key not in sources]
    chunks, report = prepare(rows, args.handbook, today)
    chunks = [
        finish_chunk(chunk, by_id.get(chunk.scholarshipId), chunk.scholarshipId in old) for chunk in chunks
    ]
    write_chunks(args.out / "chunks.parquet", chunks)
    write_report(args.out / "prepare.report.json", report)
    (args.out / "merged.json").write_text(
        json.dumps(records, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    indexed = {chunk.scholarshipId for chunk in chunks if chunk.scholarshipId}
    decided = {key for key, record in by_id.items() if record["deadlines"]}
    summary = {
        "date": today.isoformat(),
        "cleaned": len(approved),
        "expansion": len(expansion),
        "v1Only": len(old.keys() - sources.keys()),
        "afterMerge": len(rows),
        "indexed": len(indexed),
        "indexedNew": len(indexed - old.keys()),
        "indexedWithApprovedDeadline": len(indexed & decided),
        "indexedWithAnyDeadline": len({chunk.scholarshipId for chunk in chunks if chunk.deadline}),
        "closed": len(report.closedIds),
        "droppedDuplicates": len(report.duplicateIds),
        "chunks": dict(Counter(chunk.kind for chunk in chunks)),
        "handbookPages": len({chunk.chunkId.split("#")[0] for chunk in chunks if chunk.kind == "handbook"}),
    }  # fmt: skip
    (OUT / "v2Build.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=1))


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("buildV2", help="học bổng đã duyệt + nguồn mở rộng + cẩm nang → chunk v2")
    parser.add_argument("--version", type=Path, default=DATA_DIR / "versions/v1.json")
    parser.add_argument("--approved", type=Path, default=OUT / "approvedV2.json")
    parser.add_argument("--expansion", type=Path, default=OUT / "approvedExpansion.json")
    parser.add_argument("--handbook", type=Path, default=Path("handbook"))
    parser.add_argument("--out", type=Path, default=DATA_DIR / "v2")
    parser.set_defaults(handler=run)
