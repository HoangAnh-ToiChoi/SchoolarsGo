import argparse
import json
from collections import Counter
from pathlib import Path

from chatbot.cli.crawl_pages import OUT
from chatbot.data.open_filter import vn_today
from chatbot.enrich.auto import SAMPLE_SEED, SAMPLE_SHARE, decide, keep_human, sample, single_values

GROUPS = ("pilot", "holdout", "rest")
STORED_KEYS = ("status", "value", "sources", "note")


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def stored_fields(fields: dict[str, dict]) -> dict[str, dict]:
    return {name: {key: field[key] for key in STORED_KEYS if key in field} for name, field in fields.items()}


def load_items(inputs: list[Path], version: Path) -> dict[str, dict]:
    """Trang (có văn bản) của từng học bổng, kèm nước và kết quả lấy trang chính thức."""
    rows = {row["id"]: row for row in read(version)["scholarships"]}
    links = {item["scholarshipId"]: item for name in GROUPS for item in read(OUT / f"{name}.json")}
    items = {}
    for path in inputs:
        for item in read(path)["items"]:
            key = item["scholarshipId"]
            extra = {name: links[key][name] for name in ("sourceUrl", "officialUrl", "officialFetch")}
            items[key] = {**item, **extra, "country": rows[key]["country"]}
    return items


def decide_records(
    inputs: list[Path], pages: list[Path], official: Path | None, version: Path
) -> tuple[list[dict], dict[str, dict]]:
    """Bản ghi kèm gợi ý cho trường đang chờ, và bằng chứng (câu trích, link) của từng học bổng."""
    results = [row for path in inputs for row in read(path)["results"]]
    items, today = load_items(pages, version), vn_today()
    # Chỉ phần người duyệt được giữ lại; phần máy tự duyệt lần trước được tính lại từ đầu
    human = {
        record["scholarshipId"]: {
            **record,
            "fields": {k: v for k, v in record["fields"].items() if v["status"] in ("approved", "unsure")},
        }
        for record in read(OUT / "approvedV2.json")
    }
    strict = {row["scholarshipId"]: row for row in read(official)["results"]} if official else {}
    records, proofs = [], {}
    for result in sorted(results, key=lambda row: row["scholarshipId"]):
        key = result["scholarshipId"]
        old = human.get(key, {"fields": {}})
        fields = keep_human(decide(result, items[key], today, strict.get(key)), old["fields"])
        records.append({"scholarshipId": key, "title": result["title"], "fields": fields})
        if old.get("reviewedAt"):
            records[-1]["reviewedAt"] = old["reviewedAt"]
        evidence = {}
        # Câu trích từ trang chính thức đứng trước
        for run_result in filter(None, (strict.get(key), result)):
            for part in ("kept", "raw", "second"):
                for name, quotes in run_result[part]["evidence"].items():
                    evidence.setdefault(name, []).extend(quotes)
        proofs[key] = {"evidence": evidence, "sourceUrl": items[key]["sourceUrl"]}
    return records, proofs


def run(args: argparse.Namespace) -> None:
    from chatbot.enrich.review import BATCH_GUIDE, batch_rows
    from chatbot.enrich.review_page import write_page

    records, proofs = decide_records(args.input, args.pages, args.official, args.version)
    path, today = OUT / "approvedV2.json", vn_today()
    picked = sample(records)
    rows = batch_rows(records, proofs, picked, read(OUT / "openScan.json"), today)
    if args.sheet:
        write_page(rows, args.sheet, BATCH_GUIDE)
    slim = [{**record, "fields": stored_fields(record["fields"])} for record in records]
    path.write_text(json.dumps(slim, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    fields = [(name, field) for record in records for name, field in record["fields"].items()]
    values = Counter()
    for _, field in fields:
        values[field["status"]] += len(
            field["suggestions"] if field["status"] == "pending" else single_values(field)
        )
    table = {}
    for name, field in fields:
        table.setdefault(name, Counter())[field["status"]] += 1
    report = {
        "date": today.isoformat(), "scholarships": len(records), "sampleSeed": SAMPLE_SEED,
        "sampleShare": SAMPLE_SHARE, "sample": [list(entry) for entry in sorted(picked)],
        "fields": {name: dict(count) for name, count in sorted(table.items())}, "values": dict(values),
        "reviewRows": len(rows),
    }  # fmt: skip
    (OUT / "autoApproval.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(f"{len(records)} học bổng · giá trị theo trạng thái {dict(values)} · mẫu {len(picked)}")
    for name, count in report["fields"].items():
        print(f"  {name:20} {count}")
    print(f"bảng duyệt {len(rows)} dòng: {dict(Counter(row['Mục cần duyệt'] for row in rows))}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser(
        "autoApprove", help="máy tự duyệt giá trị qua đủ 3 phép kiểm, còn lại ra bảng"
    )
    parser.add_argument("--in", dest="input", type=Path, nargs="+", required=True, help="kết quả enrichFacts")
    parser.add_argument("--pages", type=Path, nargs="+", required=True, help="file đầu vào có văn bản trang")
    parser.add_argument("--official", type=Path, help="kết quả lượt chỉ đọc trang chính thức")
    parser.add_argument("--version", type=Path, required=True, help="bản chụp dữ liệu, ví dụ v1.json")
    parser.add_argument("--sheet", type=Path, help="bảng duyệt .html, đặt tên mới mỗi lần")
    parser.set_defaults(handler=run)
