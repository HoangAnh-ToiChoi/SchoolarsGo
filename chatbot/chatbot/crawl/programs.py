"""Trang chương trình học (Phần 4): trang chính thức đã duyệt và các trang chương trình nó link trực tiếp.

Đi đúng một bước: không theo link nằm trong trang con. Chỉ trang cùng host, tối đa MAX_CHILDREN mỗi trang gốc.
Luật robots.txt, giãn cách và dừng khi bị chặn nằm ở crawl/fetch.py.
"""

import asyncio
import hashlib
import re
from datetime import date
from pathlib import Path
from urllib.parse import urldefrag, urlsplit

import httpx
import trafilatura

from chatbot.crawl.fetch import MIN_DELAY_S, Sleep, cache_name, fetch_all, host_of
from chatbot.crawl.links import NOT_OFFICIAL
from chatbot.crawl.official import LINK, is_form
from chatbot.crawl.text import page_text

MAX_CHILDREN = 5
# Ít chữ hơn mức này thường là trang dựng bằng JavaScript hoặc trang chuyển tiếp
MIN_TEXT_CHARS = 200
# autoApproved: link máy duyệt qua các phép kiểm. Chương trình trích ra vẫn phải chờ người duyệt
USABLE = ("approved", "autoApproved")
START_FIELDS = ("officialUrl", "applicationUrl")
PROGRAM_LABEL = re.compile(
    r"\b(programmes?|programs?|courses?|degrees?|masters?|bachelors?|ph\.?d|doctora(l|te)|msc|mba|bsc|"
    r"tuition|fees|entry requirements?)\b|chương trình|ngành|học phí",
    re.IGNORECASE,
)
PROGRAM_PATH = re.compile(
    r"/(programmes?|programs?|courses?|degrees?|masters?|tuition|fees)\b", re.IGNORECASE
)
NOISE = re.compile(
    r"\b(news|events?|blog|login|sign-?in|contact|privacy|alumni|jobs?|vacanc\w+)\b", re.IGNORECASE
)
FILE = re.compile(r"\.(pdf|docx?|xlsx?|pptx?|zip|jpe?g|png)$", re.IGNORECASE)


def is_past(fields: dict, today: date) -> bool:
    """Hạn chung của học bổng đã qua hết. Hạn riêng một khoa thì chưa kết luận được."""
    dates = [item["date"] for item in fields.get("deadlines", {}).get("value") or [] if item["general"]]
    return bool(dates) and max(dates) < today.isoformat()


def approved_starts(records: list[dict], today: date) -> dict[str, list[str]]:
    """URL → các học bổng dùng nó. Chỉ link người hoặc máy đã duyệt, bỏ form nộp đơn và trang tổng hợp."""
    starts: dict[str, list[str]] = {}
    for record in records:
        fields = record["fields"]
        if is_past(fields, today) or fields.get("eligibleForVietnam", {}).get("value") is False:
            continue
        for name in START_FIELDS:
            entry = fields.get(name) or {}
            url = urldefrag(entry.get("value") or "")[0]
            if entry.get("status") not in USABLE or urlsplit(url).scheme not in ("http", "https"):
                continue
            if is_form(url) or NOT_OFFICIAL.search(host_of(url)):
                continue
            ids = starts.setdefault(url, [])
            if record["scholarshipId"] not in ids:
                ids.append(record["scholarshipId"])
    return starts


def program_links(html: str, url: str) -> list[str]:
    """Link cùng host nói về chương trình học. Khớp cả chữ lẫn đường dẫn thì đứng trước."""
    here, scores = urldefrag(url)[0].rstrip("/"), {}
    for label, target in LINK.findall(page_text(html, url)):
        target = urldefrag(target)[0]
        path = urlsplit(target).path
        if host_of(target) != host_of(url) or target.rstrip("/") == here or FILE.search(path):
            continue
        if NOISE.search(label) or NOISE.search(path):
            continue
        score = bool(PROGRAM_LABEL.search(label)) + bool(PROGRAM_PATH.search(path))
        if score:
            scores[target] = max(score, scores.get(target, 0))
    # sorted ổn định: cùng điểm thì giữ thứ tự trong trang
    return sorted(scores, key=lambda target: -scores[target])[:MAX_CHILDREN]


def page_markdown(html: str, url: str) -> str:
    """Nội dung chính dạng Markdown, giữ bảng. trafilatura bỏ menu, chân trang và văn bản ẩn."""
    options = {"include_tables": True, "include_comments": False, "favor_recall": True}
    return trafilatura.extract(html, url=url, output_format="markdown", **options) or ""


def read_html(folder: Path, url: str) -> str:
    return (folder / f"{cache_name(url)}.html").read_text(encoding="utf-8", errors="replace")


async def crawl_programs(
    starts: dict[str, list[str]],
    folder: Path,
    client: httpx.AsyncClient,
    sleep: Sleep = asyncio.sleep,
    refresh: bool = False,
) -> tuple[dict[str, list[str]], dict[str, dict]]:
    """Trả (URL → học bổng, chỉ mục trang)."""
    index = await fetch_all(list(starts), folder, client, sleep, refresh)
    stopped = {host_of(url) for url in starts if index[url].get("stopHost")}
    pages = {url: list(ids) for url, ids in starts.items()}
    children = []
    for url, ids in starts.items():
        if index[url]["status"] != "ok" or host_of(url) in stopped:
            continue
        for child in program_links(read_html(folder, url), index[url]["finalUrl"]):
            known = pages.setdefault(child, [])
            known += [item for item in ids if item not in known]
            children.append(child)
    children = [url for url in dict.fromkeys(children) if url not in starts]
    if children:
        # Lượt hai mở lại cùng host: vẫn giữ khoảng cách với yêu cầu cuối của lượt một
        await sleep(MIN_DELAY_S)
        index = await fetch_all(children, folder, client, sleep, refresh)
    return pages, index


def build_items(
    pages: dict[str, list[str]], index: dict[str, dict], folder: Path, loaded: dict[str, dict]
) -> tuple[list[dict], dict[str, str]]:
    """Trả (trang cần trích, URL → lý do bỏ). `loaded`: URL → {sha256, scholarshipIds} của lần nạp trước."""
    # So theo nội dung: trang trùng nội dung đã được nạp dưới địa chỉ của trang kia
    done = {page["sha256"]: set(page["scholarshipIds"]) for page in loaded.values()}
    items: dict[str, dict] = {}
    skipped = {}
    for url, ids in pages.items():
        row = index[url]
        if row["status"] != "ok":
            skipped[url] = row["reason"]
            continue
        text = page_markdown(read_html(folder, url), row["finalUrl"])
        if len(text) < MIN_TEXT_CHARS:
            skipped[url] = "quá ít chữ sau khi làm sạch"
            continue
        digest = hashlib.sha256(text.encode()).hexdigest()
        if set(ids) <= done.get(digest, set()):
            skipped[url] = "không đổi từ lần nạp trước"
            continue
        # Hai địa chỉ cùng nội dung: trích một lần cho mọi học bổng liên quan
        item = items.setdefault(
            digest,
            {
                "url": row["finalUrl"],
                "sha256": digest,
                "crawledAt": row["fetchedAt"],
                "scholarshipIds": [],
                "text": text,
            },
        )
        item["scholarshipIds"] += [i for i in ids if i not in item["scholarshipIds"]]
    return list(items.values()), skipped
