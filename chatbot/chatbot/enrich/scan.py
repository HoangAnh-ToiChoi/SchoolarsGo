"""Rà học bổng đang mở: nghi đã đóng, nghi trùng, nghi không dành cho người Việt. Chỉ gợi ý, không xóa gì."""

import re
from datetime import date
from itertools import combinations

from chatbot.enrich.check import dates_in, years_in
from chatbot.enrich.facts import VIETNAM
from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.name_words import GENERIC

CLOSED = re.compile(
    r"applications? (?:for [^.]{0,60} )?(?:are|is|have|has)(?: been| now| currently)* closed|"
    r"no longer (?:accepting|open)|deadline (?:has|have) passed|(?:call|round) is (?:now )?closed",
    re.I,
)
DEADLINE = re.compile(r"deadline|closing date|apply by|closes? on|last date|submitted by", re.I)
ONLY_FOR = re.compile(
    r"(?:only|must be|exclusively|restricted to|open to)[^.]{0,60}"
    r"(?:citizens?|nationals?|permanent residents?) (?:of|from)\b[^.]*",
    re.I,
)
WIDE = re.compile(
    r"all countries|any country|international|asean|asia|developing|worldwide|non-e[ue]|outside|"
    # "các nước đủ điều kiện" mà không kể tên thì chưa nói gì về Việt Nam
    r"eligible|listed|selected|borrowing|assistance",
    re.I,
)
SAME = 0.75
# Trang gom chung của một trường có tên rất ngắn: phải giống cả hai chiều mới coi là trùng
SAME_BOTH_WAYS = 0.5
MIN_SHARED = 2


def core(title: str, country: str) -> set[str]:
    """Chữ nhận ra một học bổng: bỏ năm, chữ chung và tên nước."""
    places = set(words(plain(country)))
    return {w for w in words(plain(title)) if not w.isdigit() and len(w) > 1} - GENERIC - places


def similar(first: dict, second: dict) -> float:
    a, b = (core(row["title"], row["country"] or "") for row in (first, second))
    shared = a & b
    if len(shared) < min(MIN_SHARED, len(a), len(b)) or not shared:
        return 0.0
    return len(shared) / min(len(a), len(b)) if len(shared) > SAME_BOTH_WAYS * len(a | b) else 0.0


def duplicates(rows: list[dict], official: dict[str, str]) -> list[dict]:
    """Cặp nghi trùng: tên gần như nhau trong cùng nước, hoặc cùng một trang chính thức."""
    found = []
    for a, b in combinations(rows, 2):
        score = similar(a, b) if a["country"] == b["country"] else 0.0
        link = official.get(a["id"])
        same_page = bool(link) and link == official.get(b["id"])
        if score >= SAME or same_page:
            why = "cùng trang chính thức" if same_page else f"tên giống nhau {score:.0%}"
            found.append({"ids": [a["id"], b["id"]], "why": why})
    return found


def closed_reasons(row: dict, pages: list[dict], today: date) -> list[str]:
    reasons, dates = [], set()
    for page in pages:
        for line in page["text"].split("\n"):
            if CLOSED.search(line) and "?" not in line:
                reasons.append(f"{page['kind']}: {line.strip()[:160]}")
            if DEADLINE.search(line):
                dates |= dates_in(line)
    if dates and max(dates) < today:
        reasons.append(f"mọi hạn ghi trên trang đều đã qua, muộn nhất {max(dates)}")
    years = years_in(row["title"])
    if not row["deadline"] and years and max(years) <= today.year:
        reasons.append(f"tên ghi năm {max(years)}, không có hạn trong dữ liệu")
    return reasons


def vietnam_reasons(row: dict, pages: list[dict]) -> list[str]:
    """Câu giới hạn quốc tịch mà không nhắc Việt Nam hay nhóm nước rộng."""
    reasons = []
    for page in pages:
        for line in page["text"].split("\n"):
            match = ONLY_FOR.search(line)
            if match and not WIDE.search(line) and not VIETNAM.search(line):
                reasons.append(f"{page['kind']}: {match[0].strip()[:160]}")
    if row["country"] == "Vietnam":
        reasons.append("học bổng tại Việt Nam: có thể chỉ dành cho người nước ngoài")
    return reasons
