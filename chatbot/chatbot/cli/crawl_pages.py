import argparse
import asyncio
import csv
import json
from collections import Counter
from itertools import chain, zip_longest
from pathlib import Path

from chatbot.cli.paths import DATA_DIR, SCHOLARSHIPS
from chatbot.crawl.fetch import cache_name, fetch_all, host_of, make_client
from chatbot.crawl.links import official_candidates
from chatbot.data.export_reader import read_rows
from chatbot.data.open_filter import is_open, vn_today
from chatbot.data.scope_filter import is_scholarship
from chatbot.schemas.data import ScholarshipRow

PAGES = DATA_DIR / "pages"
# robots.txt trả 403 ngày 22/12/2026: không gọi lại trang này, đi thẳng tới trang chính thức của học bổng
REFUSED_HOSTS = {"scholarshipregion.com"}
OUT = Path("crawl")
FIELDS = ("scholarshipId", "title", "sourceUrl", "candidateUrl", "linkText", "reasons", "decision")


def spread(rows: list[ScholarshipRow]) -> list[ScholarshipRow]:
    """Xen kẽ các host: `--limit 5` thử được mỗi host một trang."""
    hosts: dict[str, list[ScholarshipRow]] = {}
    for row in rows:
        hosts.setdefault(host_of(row.source_url), []).append(row)
    return [row for row in chain.from_iterable(zip_longest(*hosts.values())) if row]


def read_decisions(path: Path) -> dict[tuple[str, str], str]:
    """Cột decision do người duyệt điền: chạy lại lệnh không được làm mất."""
    if not path.exists():
        return {}
    with path.open(encoding="utf-8", newline="") as file:
        return {(row["scholarshipId"], row["candidateUrl"]): row["decision"] for row in csv.DictReader(file)}


def link_rows(rows: list[ScholarshipRow], index: dict, decisions: dict) -> list[dict]:
    found = []
    for row in rows:
        if index.get(row.source_url, {}).get("status") != "ok":
            continue
        html = (PAGES / f"{cache_name(row.source_url)}.html").read_text(encoding="utf-8", errors="replace")
        for link in official_candidates(html, row.source_url):
            values = (
                row.id,
                row.title,
                row.source_url,
                link["url"],
                link["text"],
                "; ".join(link["reasons"]),
            )
            found.append(dict(zip(FIELDS, (*values, decisions.get((row.id, link["url"]), "")), strict=True)))
    return found


def summarize(rows: list[ScholarshipRow], index: dict, links: list[dict]) -> dict:
    pages = [(host_of(row.source_url), index.get(row.source_url, {"status": "pending"})) for row in rows]
    best = {}
    for link in links:
        best.setdefault(link["scholarshipId"], link["reasons"])
    return {
        "scholarships": len(rows),
        "pages": dict(Counter(page["status"] for _, page in pages)),
        "byHost": {
            host: dict(Counter(page["status"] for name, page in pages if name == host))
            for host in sorted({host for host, _ in pages})
        },
        "skipReasons": dict(Counter(page["reason"] for _, page in pages if page["status"] == "skipped")),
        "changed": sum(bool(page.get("changed")) for _, page in pages),
        "candidates": len(links),
        "scholarshipsWithCandidate": len(best),
        "scholarshipsWithReason": sum(bool(reasons) for reasons in best.values()),
    }


async def crawl(urls: list[str], refresh: bool) -> dict:
    async with make_client() as client:
        return await fetch_all(urls, PAGES, client, refresh=refresh)


def run(args: argparse.Namespace) -> None:
    today = vn_today()
    rows = [
        row for row in read_rows(args.input) if row.source_url and is_open(row, today) and is_scholarship(row)
    ]
    rows = spread(rows)[: args.limit]
    allowed = [row.source_url for row in rows if host_of(row.source_url) not in REFUSED_HOSTS]
    index = asyncio.run(crawl(allowed, args.refresh))
    path = OUT / "officialLinks.csv"
    links = link_rows(rows, index, read_decisions(path))
    summary = summarize(rows, index, links)
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    if args.limit:
        for link in links:
            print(
                link["title"][:45],
                "|",
                link["candidateUrl"][:90],
                "|",
                link["linkText"][:40],
                "|",
                link["reasons"],
            )
        return
    OUT.mkdir(exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(sorted(links, key=lambda link: link["title"]))
    (OUT / "summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("crawlPages", help="lấy trang nguồn học bổng còn mở, gợi ý link chính thức")
    parser.add_argument("--in", dest="input", type=Path, default=SCHOLARSHIPS)
    parser.add_argument("--limit", type=int, default=None, help="chạy thử vài trang, không ghi file kết quả")
    parser.add_argument("--refresh", action="store_true", help="lấy lại cả trang đã có, so hash")
    parser.set_defaults(handler=run)
