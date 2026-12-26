"""Bản dữ liệu v2: `buildV2` gộp học bổng đã làm sạch với nguồn mở rộng, `loadV2` nạp vào chỗ riêng.

Không lệnh nào đụng bảng và collection đang phục vụ: loadV2 chỉ chạy khi DATA_VERSION có giá trị.
"""

import argparse
import json
import re
from collections import Counter
from pathlib import Path

from chatbot import factory
from chatbot.cli.crawl_pages import OUT, PAGES
from chatbot.cli.paths import DATA_DIR
from chatbot.config.settings import get_settings
from chatbot.crawl.fetch import read_index
from chatbot.data.load import load_index
from chatbot.data.open_filter import is_open, vn_today
from chatbot.data.prepare import prepare, read_chunks, write_chunks, write_report
from chatbot.data.sync_api import read_mirror, write_mirror
from chatbot.db.versions import create_schema, replace_rows
from chatbot.enrich.merge import merge_records, normalize_record
from chatbot.enrich.v2rows import (
    apply_fix,
    fix_admissions,
    fixed_entries,
    flatten,
    restore_links,
    to_row,
    usable,
)
from chatbot.schemas.data import ScholarshipRow

V2 = DATA_DIR / "v2"
ROWS = "scholarships.jsonl"
ROUND_OVER = re.compile("kỳ (?:trước|gần nhất) đã đóng")


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def plain_row(row: dict) -> ScholarshipRow:
    return ScholarshipRow(**{name: row[name] for name in ScholarshipRow.model_fields if name in row})


def build_rows(
    old: dict,
    approved: list,
    expansion: list,
    collected: dict,
    today,
    hold: dict[str, str] | None = None,
    admissions: dict[str, list] | None = None,
    checked: dict[str, str] | None = None,
    fixes: dict[str, dict] | None = None,
) -> dict[str, list]:
    """`old`: học bổng v1 đang phục vụ theo id. `hold`: id bị giữ lại kèm lý do, dù là học bổng cũ.
    `fixes`: hạn sửa tay sau khi đọc lại trang chính thức.

    Trả `rows`, cùng id các học bổng phải chờ người.
    """
    hold, fixes = hold or {}, fixes or {}
    extras = {item["scholarshipId"]: item for item in expansion}
    flat = [flatten(record, old[record["scholarshipId"]]) for record in approved]
    flat += [flatten(record, record) for record in expansion]
    flat = [apply_fix(item, fixes.get(item["scholarshipId"])) for item in flat]
    raw = {item["scholarshipId"]: item for item in flat}
    # Bỏ trước khi gộp: ẩn một trong hai bản ghi trùng thì bản kia phải còn
    waiting = [key for key in raw if key in hold]
    flat = [item for item in flat if item["scholarshipId"] not in hold]
    merged = merge_records([normalize_record(item, item["sourceType"]) for item in flat])
    rows = []
    for record in merged:
        key = record["scholarshipId"]
        fix = fixes.get(key, {})
        about = {
            "raw": raw[key],
            "texts": extras.get(key, {}).get("texts", {}),
            "recurring": fix.get("recurring", extras.get(key, {}).get("recurring")),
            "collected": collected.get(key, {}).get("deadlines"),
            "admissions": fixed_entries(fix) + (admissions or {}).get(key, []),
            "checkedAt": fix.get("checkedAt") or (checked or {}).get(key),
            "closed": fix.get("closed"),
            "fixed": bool(fix),
        }
        shown = restore_links(record, raw[key])
        if key not in old and not usable(shown, about, today):
            waiting.append(key)
            continue
        rows.append(to_row(shown, reopened(old.get(key), fix, today), about, today))
    # Học bổng chưa lấy được trang nào: giữ nguyên dữ liệu v1
    rows += [plain_row(row) for key, row in old.items() if key not in raw and key not in hold]
    return {"rows": rows, "waiting": waiting}


def reopened(row: dict | None, fix: dict, today) -> dict | None:
    """v1 tắt học bổng khi mốc duy nhất nó giữ đã qua; trang chính thức còn mốc tới thì bật lại."""
    coming = any((item["date"] or "") >= today.isoformat() for item in fix.get("deadlines", []))
    return {**row, "is_active": True} if row and coming else row


def add_old(approved: list, old: dict, version: dict, fixes: dict) -> list:
    """Học bổng v1 chưa lấy được trang nào mà đã sửa tay: thêm vào phần đã duyệt, chưa có trường nào."""
    every = {row["id"]: row for row in version["scholarships"]}
    new = sorted(fixes.keys() & every.keys() - {record["scholarshipId"] for record in approved})
    old.update({key: every[key] for key in new})
    return approved + [{"scholarshipId": key, "title": every[key]["title"], "fields": {}} for key in new]


def checked_dates(records: list[dict], owner: dict, pages: dict) -> dict[str, str]:
    """Ngày kiểm hạn: ngày chủ dự án duyệt, không có thì ngày máy tải trang chứng minh (cũ nhất).

    Không biết thì bỏ trống, không lấy ngày dựng dữ liệu.
    """
    checked = {}
    for record in records:
        sources = (record["fields"].get("deadlines") or {}).get("sources") or []
        fetched = [
            pages[url]["fetchedAt"][:10] for url in sources if pages.get(url, {}).get("status") == "ok"
        ]
        if fetched:
            checked[record["scholarshipId"]] = min(fetched)
    for key, decision in owner.items():
        if "deadlines" in decision.get("fields", {}) and decision.get("decidedAt"):
            checked[key] = decision["decidedAt"]
    return checked


def build(args: argparse.Namespace) -> None:
    version, today = read(args.version), vn_today()
    served = {point["payload"]["scholarshipId"] for point in version["points"]}
    old = {row["id"]: row for row in version["scholarships"] if row["id"] in served}
    approved, expansion = read(args.approved), read(args.expansion)
    collected = {item["scholarshipId"]: item for item in read(args.collected)}
    hold, admissions, owner, deadlines = (
        read(path) if path.exists() else {}
        for path in (args.hold, args.admissions, args.owner, args.deadlines)
    )
    approved = add_old(approved, old, version, deadlines)
    if unknown := deadlines.keys() - {record["scholarshipId"] for record in approved + expansion}:
        raise SystemExit(f"{args.deadlines} có học bổng không thuộc bản v2: {sorted(unknown)}")
    admissions = fix_admissions(admissions, read(args.fixes) if args.fixes.exists() else {})
    checked = checked_dates(approved + expansion, owner, read_index(args.pages))
    built = build_rows(old, approved, expansion, collected, today, hold, admissions, checked, deadlines)
    # v1 chỉ đưa học bổng còn mở vào index. Học bổng đã hết hạn vẫn phải ở trong bảng để trả lời "đã hết hạn"
    ended = [plain_row(row) for row in version["scholarships"] if row["id"] not in old.keys() | hold.keys()]
    rows = built["rows"] + [row for row in ended if not is_open(row, today)]
    chunks, report = prepare(rows, args.handbook, today)
    write_chunks(args.out / "chunks.parquet", chunks)
    write_report(args.out / "prepare.report.json", report)
    write_mirror(args.out / ROWS, {row.id: row for row in rows})
    indexed = {chunk.scholarshipId for chunk in chunks if chunk.scholarshipId}
    summary = {
        "date": today.isoformat(),
        "cleaned": len(approved),
        "expansion": len(expansion),
        "waitingForPerson": len(built["waiting"]),
        "rows": len(rows),
        "indexed": len(indexed),
        "indexedNew": len(indexed - old.keys()),
        "indexedWithDeadline": len({chunk.scholarshipId for chunk in chunks if chunk.deadline}),
        "indexedWithAdmission": sum(
            row.id in indexed and any(entry.kind == "admission" for entry in row.deadlines or [])
            for row in rows
        ),
        "reopening": sum(bool(ROUND_OVER.search(row.key_info or "")) for row in rows),
        "deadlineFixes": len(deadlines),
        "closed": len(report.closedIds),
        "droppedDuplicates": len(report.duplicateIds),
        "chunks": dict(Counter(chunk.kind for chunk in chunks)),
        "handbookPages": len({chunk.chunkId.split("#")[0] for chunk in chunks if chunk.kind == "handbook"}),
        "countries": dict(Counter(row.country for row in rows if row.id in indexed).most_common()),
    }
    (OUT / "v2Build.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=1))


def load(args: argparse.Namespace) -> None:
    settings = get_settings()
    if not settings.data_version:
        raise SystemExit("Đặt DATA_VERSION=v2: lệnh này không nạp vào bản đang phục vụ")
    rows = list(read_mirror(args.data / ROWS).values())
    base = settings.model_copy(update={"data_version": ""})
    with factory.connect_postgres(base) as connection:
        create_schema(connection, settings.data_version)
    with factory.connect_postgres(settings) as connection, connection.cursor() as cursor:
        count = replace_rows(cursor, rows)
    client = factory.make_qdrant(settings)
    # Dựng lại từ đầu: chunk của lần dựng trước không được sót
    if client.collection_exists(settings.collection):
        client.delete_collection(settings.collection)
    chunks = read_chunks(args.data / "chunks.parquet")
    loaded = load_index(client, chunks, args.data / "vectors.parquet", None, settings.collection)
    print(f"{count} học bổng → schema {settings.data_version}, {loaded} chunk → {settings.collection}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("buildV2", help="học bổng đã duyệt + nguồn mở rộng + cẩm nang → chunk v2")
    parser.add_argument("--version", type=Path, default=DATA_DIR / "versions/v1.json")
    parser.add_argument("--approved", type=Path, default=OUT / "approvedV2.json")
    parser.add_argument("--expansion", type=Path, default=OUT / "approvedExpansion.json")
    parser.add_argument("--collected", type=Path, default=OUT / "expansion.json")
    parser.add_argument("--hold", type=Path, default=OUT / "v2Hold.json", help="{id: lý do} giữ ngoài bản v2")
    parser.add_argument("--admissions", type=Path, default=OUT / "admissionDeadlines.json")
    parser.add_argument(
        "--fixes", type=Path, default=OUT / "admissionFixes.json", help="sửa tay mốc đã trích"
    )
    parser.add_argument(
        "--deadlines", type=Path, default=OUT / "deadlineFixes.json", help="hạn sửa theo trang chính thức"
    )
    parser.add_argument("--owner", type=Path, default=OUT / "ownerDecisions.json")
    parser.add_argument("--pages", type=Path, default=PAGES, help="thư mục trang đã tải, lấy ngày tải")
    parser.add_argument("--handbook", type=Path, default=Path("handbook"))
    parser.add_argument("--out", type=Path, default=V2)
    parser.set_defaults(handler=build)
    parser = commands.add_parser("loadV2", help="nạp bản v2 vào schema và collection của DATA_VERSION")
    parser.add_argument("--data", type=Path, default=V2)
    parser.set_defaults(handler=load)
