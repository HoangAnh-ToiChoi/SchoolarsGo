import argparse
import json
from collections import Counter
from pathlib import Path

from chatbot.cli.crawl_pages import OUT
from chatbot.cli.enrich import ANSWER_KEYS
from chatbot.data.open_filter import vn_today


def make(args: argparse.Namespace) -> None:
    # openpyxl chỉ cần cho hai lệnh này, không cài vào chatbot chạy thật
    from chatbot.enrich.review import review_rows, write_sheet
    from chatbot.enrich.review_page import write_page

    group = args.input.stem.split("Output")[0]
    results = json.loads(args.input.read_text(encoding="utf-8"))["results"]
    answers = json.loads((OUT / ANSWER_KEYS[group]).read_text(encoding="utf-8"))["answers"]
    items = json.loads((OUT / f"{group}.json").read_text(encoding="utf-8"))
    sources = {item["scholarshipId"][:8]: item["officialUrl"] or item["sourceUrl"] for item in items}
    rows = review_rows(results, answers, sources, vn_today())
    (write_page if args.out.suffix == ".html" else write_sheet)(rows, args.out)
    print(f"{len(rows)} dòng, {sum(bool(row['Lệch?']) for row in rows)} dòng lệch → {args.out}")


def read(args: argparse.Namespace) -> None:
    from chatbot.enrich.review import read_review

    decisions, problems = read_review(args.input)
    print(f"{len(decisions)} dòng đã duyệt: {dict(Counter(item['verdict'] for item in decisions))}")
    for problem in problems:
        print(f"  {problem}")
    if problems:
        raise SystemExit("Sửa các dòng trên rồi chạy lại, chưa ghi file")
    args.out.write_text(json.dumps(decisions, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"→ {args.out}")


def approve_run(args: argparse.Namespace) -> None:
    from chatbot.enrich.approve import approve, label_score

    results = json.loads(args.input.read_text(encoding="utf-8"))["results"]
    decisions = json.loads(args.decisions.read_text(encoding="utf-8"))
    unknown = {item["scholarshipId"] for item in decisions} - {row["scholarshipId"][:8] for row in results}
    if unknown:
        raise SystemExit(f"bảng duyệt có học bổng không thuộc lượt trích này: {sorted(unknown)}")
    notes = json.loads((OUT / "approvalNotes.json").read_text(encoding="utf-8"))
    records = approve(results, decisions, notes, args.reviewedAt)
    args.out.write_text(json.dumps(records, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    score = {"run": args.input.stem, "reviewedAt": args.reviewedAt, "labels": label_score(decisions)}
    args.score.write_text(json.dumps(score, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for name, row in score["labels"].items():
        print(f"{name:20} {row}")
    print(f"{len(records)} học bổng → {args.out}")


def register(commands: argparse._SubParsersAction) -> None:
    making = commands.add_parser(
        "reviewSheet",
        help="tạo bảng duyệt từ kết quả trích: --out đuôi .xlsx (Excel) hoặc .html (trình duyệt)",
    )
    making.set_defaults(handler=make)
    reading = commands.add_parser("reviewRead", help="đọc lại bảng đã duyệt (.xlsx hoặc .json)")
    reading.set_defaults(handler=read)
    for parser in (making, reading):
        parser.add_argument("--in", dest="input", type=Path, required=True)
        parser.add_argument("--out", type=Path, required=True)
    approving = commands.add_parser("reviewApprove", help="ghép phần đã duyệt vào kết quả trích → dữ liệu v2")
    approving.add_argument("--in", dest="input", type=Path, required=True)
    for name in ("--decisions", "--out", "--score"):
        approving.add_argument(name, type=Path, required=True)
    approving.add_argument("--reviewedAt", required=True)
    approving.set_defaults(handler=approve_run)
