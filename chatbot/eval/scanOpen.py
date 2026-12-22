"""Rà 80 học bổng đang mở của dữ liệu v1 → crawl/openScan.json. Máy chỉ gợi ý, người duyệt quyết định.

uv run python eval/scanOpen.py 2026-12-23
"""

import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from chatbot.cli.crawl_pages import PAGES  # noqa: E402
from chatbot.crawl.fetch import cache_name  # noqa: E402
from chatbot.crawl.text import page_text  # noqa: E402
from chatbot.enrich.scan import closed_reasons, duplicates, vietnam_reasons  # noqa: E402

GROUPS = ("pilot", "holdout", "rest")


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def load_pages(item: dict) -> list[dict]:
    pages = []
    for page in item["pages"]:
        html = (PAGES / f"{cache_name(page['url'])}.html").read_text(encoding="utf-8", errors="replace")
        pages.append({"kind": page["kind"], "url": page["url"], "text": page_text(html, page["url"])})
    return pages


def main(day: str) -> None:
    today, version = date.fromisoformat(day), read(ROOT / ".data/versions/v1.json")
    indexed = {point["payload"]["scholarshipId"] for point in version["points"]}
    rows = [row for row in version["scholarships"] if row["id"] in indexed]
    items = {item["scholarshipId"]: item for name in GROUPS for item in read(ROOT / f"crawl/{name}.json")}
    found = {}
    for row in rows:
        pages = load_pages(items[row["id"]]) if row["id"] in items else []
        reasons = {"closed": closed_reasons(row, pages, today), "notVietnam": vietnam_reasons(row, pages)}
        if any(reasons.values()) or not pages:
            found[row["id"]] = {"title": row["title"], "pages": len(pages), **reasons}
    official = {key: item["officialUrl"] for key, item in items.items() if item["officialUrl"]}
    titles = {row["id"]: row["title"] for row in rows}
    pairs = [{**pair, "titles": [titles[key] for key in pair["ids"]]} for pair in duplicates(rows, official)]
    report = {"date": day, "scholarships": len(rows), "flags": found, "duplicates": pairs}
    out = ROOT / "crawl/openScan.json"
    out.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for name in ("closed", "notVietnam"):
        print(name, sum(bool(item[name]) for item in found.values()))
    print("không có trang nào", sum(not item["pages"] for item in found.values()), "· cặp trùng", len(pairs))


if __name__ == "__main__":
    main(sys.argv[1])
