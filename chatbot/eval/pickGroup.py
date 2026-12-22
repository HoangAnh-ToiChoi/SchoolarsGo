"""Rút một nhóm học bổng chưa trích rồi lấy trang nguồn và trang chính thức của chúng.

    uv run python eval/pickGroup.py holdout   # 10 học bổng ngẫu nhiên có seed (đã chạy 23/12/2026)
    uv run python eval/pickGroup.py rest      # mọi học bổng còn lại

Ghi crawl/<nhóm>.json (id, link, kết quả lấy trang). HTML nằm ở .data/pages (gitignore).
"""

import asyncio
import json
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from chatbot.cli.crawl_pages import OUT, PAGES, REFUSED_HOSTS, crawl  # noqa: E402
from chatbot.crawl.fetch import cache_name, host_of  # noqa: E402
from chatbot.crawl.links import official_candidates  # noqa: E402
from chatbot.crawl.official import choose_official, subpages  # noqa: E402
from chatbot.crawl.text import page_text  # noqa: E402

SEED = 20261223
SIZES = {"holdout": 10, "rest": None}
BEFORE = {"holdout": ("pilot",), "rest": ("pilot", "holdout")}


def pick(group: str) -> list[dict]:
    """Xen kẽ các trang nguồn để nhóm nhỏ vẫn có đủ kiểu trình bày."""
    version = json.loads((HERE.parent / ".data/versions/v1.json").read_text(encoding="utf-8"))
    indexed = {point["payload"]["scholarshipId"] for point in version["points"]}
    used = {
        item["scholarshipId"]
        for name in BEFORE[group]
        for item in json.loads((OUT / f"{name}.json").read_text(encoding="utf-8"))
    }
    hosts: dict[str, list[dict]] = {}
    for row in sorted(version["scholarships"], key=lambda row: row["id"]):
        host = host_of(row["source_url"] or "")
        if row["id"] in indexed - used and host and host not in REFUSED_HOSTS:
            hosts.setdefault(host, []).append(row)
    chance = random.Random(SEED)
    for rows in hosts.values():
        chance.shuffle(rows)
    longest = max(map(len, hosts.values()))
    order = [rows[i] for i in range(longest) for _, rows in sorted(hosts.items()) if i < len(rows)]
    return order[: SIZES[group]]


def html_of(url: str) -> str:
    return (PAGES / f"{cache_name(url)}.html").read_text(encoding="utf-8", errors="replace")


def fetched(index: dict, url: str) -> bool:
    return index.get(url, {}).get("status") == "ok"


def main(group: str) -> None:
    rows = pick(group)
    index = asyncio.run(crawl([row["source_url"] for row in rows], refresh=False))
    official = {}
    for row in rows:
        if fetched(index, row["source_url"]):
            html = html_of(row["source_url"])
            text = page_text(html, row["source_url"])
            official[row["id"]] = choose_official(
                official_candidates(html, row["source_url"]), row["title"], text
            )
    links = [link["url"] for link in official.values() if link]
    index = asyncio.run(crawl(links, refresh=False))
    children = {url: subpages(page_text(html_of(url), url), url) for url in links if fetched(index, url)}
    index = asyncio.run(crawl([url for urls in children.values() for url in urls], refresh=False))
    items = []
    for row in rows:
        link = (official.get(row["id"]) or {}).get("url")
        pages = [("aggregator", row["source_url"])]
        pages += [("official", url) for url in (link, *children.get(link, [])) if url]
        reason = index[link].get("reason", "ok") if link else "không tìm thấy link"
        items.append({
            "scholarshipId": row["id"], "title": row["title"], "sourceUrl": row["source_url"],
            "officialUrl": link, "officialFetch": reason,
            "pages": [{"kind": kind, "url": url} for kind, url in pages if fetched(index, url)],
        })  # fmt: skip
    (OUT / f"{group}.json").write_text(
        json.dumps(items, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    for item in items:
        print(
            item["title"][:60], "|", item["officialUrl"], "|", item["officialFetch"], "|", len(item["pages"])
        )


if __name__ == "__main__":
    main(sys.argv[1])
