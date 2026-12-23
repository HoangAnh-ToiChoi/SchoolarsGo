"""Kiểm nguồn mở rộng: `expandPack`, `expandInput` (tải trang gốc), `enrichFacts`, `expandApprove`."""

import argparse
import asyncio
import json
from collections import Counter
from pathlib import Path

from chatbot.cli.auto_approve import read, stored_fields
from chatbot.cli.crawl_pages import OUT, PAGES
from chatbot.cli.merge_data import read_records
from chatbot.cli.paths import DATA_DIR
from chatbot.crawl.fetch import cache_name, fetch_all, make_client
from chatbot.crawl.text import page_text, pdf_text
from chatbot.data.open_filter import vn_today
from chatbot.enrich.auto import SAMPLE_SEED, keep_human, sample
from chatbot.enrich.expansion import (
    all_urls,
    approve_record,
    by_urgency,
    owner_record,
    pack,
    quote_status,
    to_item,
)

INPUT = DATA_DIR / "expansionInput.json"
# Phần chưa trích, để lượt sau không trả tiền lại cho học bổng đã xong
TODO = DATA_DIR / "expansionTodoInput.json"


def write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


async def crawl(urls: list[str]) -> dict:
    async with make_client() as client:
        return await fetch_all(urls, PAGES, client, pdf=True)


def saved_text(url: str) -> str:
    path = PAGES / f"{cache_name(url)}.pdf"
    if path.exists():
        return pdf_text(path)
    return page_text(path.with_suffix(".html").read_text(encoding="utf-8", errors="replace"), url)


def pack_records(args: argparse.Namespace) -> None:
    records = by_urgency([record for path in args.input for record in read_records(path)], vn_today())
    write(args.out, [pack(record) for record in records])
    print(f"{len(records)} bản ghi → {args.out}")


def build_input(args: argparse.Namespace) -> None:
    records = by_urgency([record for path in args.input for record in read_records(path)], vn_today())
    index = asyncio.run(crawl([url for record in records for url in all_urls(record)]))
    statuses = {url: row.get("reason", row["status"]) for url, row in index.items()}
    texts = {}
    for url in {url for record in records for url in all_urls(record)}:
        if index.get(url, {}).get("status") == "ok":
            texts[url] = saved_text(url)
    items = [to_item(record, texts, statuses) for record in records]
    missing = [item for item in items if not item["pages"]]
    ready = [item for item in items if item["pages"]]
    done = {row["scholarshipId"] for path in args.done for row in read(path)["results"]}
    todo = [item for item in ready if item["scholarshipId"] not in done]
    write(INPUT, {"items": ready})
    write(TODO, {"items": todo})
    quotes = Counter(status for record in records for status in quote_status(record, texts).values())
    report = {
        "date": vn_today().isoformat(),
        "records": len(records),
        "withPages": len(ready),
        "todo": len(todo),
        "pages": len(texts),
        "quotes": dict(quotes),
        "failures": dict(Counter(item["officialFetch"] for item in missing)),
        "noPages": [{"title": item["title"], "why": item["officialFetch"]} for item in missing],
    }
    write(OUT / "expansionScan.json", report)
    # Cho thread thu thập sửa câu trích sai: chỉ có mã học bổng, trường, kết quả
    write(OUT / "expansionQuotes.json", {r["scholarshipId"]: quote_status(r, texts) for r in records})
    print(json.dumps({key: value for key, value in report.items() if key != "noPages"}, ensure_ascii=False))


def decide_records(
    inputs: list[Path], results_paths: list[Path], owner_path: Path
) -> tuple[list[dict], dict[str, dict]]:
    """Bản ghi kèm gợi ý cho trường đang chờ, và bằng chứng (câu trích, link) của từng học bổng."""
    collected = {record["scholarshipId"]: record for path in inputs for record in read_records(path)}
    items = {item["scholarshipId"]: item for item in read(INPUT)["items"]}
    results = [row for path in results_paths for row in read(path)["results"]]
    # Quyết định của người nằm ở file riêng để chạy lại lệnh này không làm mất
    owner = read(owner_path) if owner_path.exists() else {}
    if unknown := owner.keys() - collected.keys():
        raise SystemExit(f"{owner_path} có học bổng không thuộc nguồn mở rộng: {sorted(unknown)}")
    # Máy không tải được trang nhưng người đã đọc và duyệt: chỉ có phần người duyệt
    unread = sorted(owner.keys() - {result["scholarshipId"] for result in results})
    records, proofs = [], {}
    for result in sorted(results, key=lambda row: row["scholarshipId"]):
        key = result["scholarshipId"]
        record = approve_record(collected[key], result, items[key], vn_today())
        record["fields"] = keep_human(record["fields"], owner.get(key, {}).get("fields", {}))
        records.append(record)
        evidence: dict[str, list] = {}
        for part in ("kept", "raw", "second"):
            for name, quotes in result[part]["evidence"].items():
                evidence.setdefault(name, []).extend(quotes)
        proofs[key] = {"evidence": evidence, "sourceUrl": items[key]["sourceUrl"]}
    for key in unread:
        records.append(owner_record(collected[key], owner[key]["fields"]))
        proofs[key] = {"evidence": {}, "sourceUrl": collected[key]["officialUrl"]}
    return records, proofs


def approve(args: argparse.Namespace) -> None:
    from chatbot.enrich.review import BATCH_GUIDE, batch_rows
    from chatbot.enrich.review_page import write_page

    records, proofs = decide_records(args.input, args.results, args.owner)
    picked = sample(records)
    if args.sheet:
        rows = batch_rows(records, proofs, picked, {"flags": {}, "duplicates": []}, vn_today())
        write_page(rows, args.sheet, BATCH_GUIDE)
        print(f"bảng duyệt {len(rows)} dòng")
    slim = [{**record, "fields": stored_fields(record["fields"])} for record in records]
    write(OUT / "approvedExpansion.json", slim)
    table: dict[str, Counter] = {}
    for record in records:
        for name, field in record["fields"].items():
            table.setdefault(name, Counter())[field["status"]] += 1
    report = {"date": vn_today().isoformat(), "records": len(records), "sampleSeed": SAMPLE_SEED}
    report |= {"sample": len(picked), "fields": {name: dict(count) for name, count in sorted(table.items())}}
    write(OUT / "expansionApproval.json", report)
    print(json.dumps(report, ensure_ascii=False))


def register(commands: argparse._SubParsersAction) -> None:
    packing = commands.add_parser("expandPack", help="gộp bản thu thập thành file commit được, bỏ câu trích")
    packing.add_argument("--in", dest="input", type=Path, nargs="+", required=True, help="expansion/*.json")
    packing.add_argument("--out", type=Path, default=OUT / "expansion.json")
    packing.set_defaults(handler=pack_records)
    first = commands.add_parser("expandInput", help="tải trang gốc của nguồn mở rộng, so câu trích")
    first.add_argument("--in", dest="input", type=Path, nargs="+", default=[OUT / "expansion.json"])
    first.add_argument("--done", type=Path, nargs="*", default=[], help="kết quả enrichFacts đã có")
    first.set_defaults(handler=build_input)
    second = commands.add_parser("expandApprove", help="máy tự duyệt nguồn mở rộng sau enrichFacts")
    second.add_argument("--in", dest="input", type=Path, nargs="+", default=[OUT / "expansion.json"])
    second.add_argument("--results", type=Path, nargs="+", required=True, help="kết quả enrichFacts")
    second.add_argument("--owner", type=Path, default=OUT / "ownerDecisions.json", help="phần người đã duyệt")
    second.add_argument("--sheet", type=Path, help="bảng duyệt .html, đặt tên mới mỗi lần")
    second.set_defaults(handler=approve)
