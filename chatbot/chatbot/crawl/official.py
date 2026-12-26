"""Chọn trang chính thức và trang con cần đọc từ các link ứng viên. Vẫn chờ người duyệt xác nhận."""

import re
from urllib.parse import urldefrag, urlsplit

from chatbot.crawl.fetch import host_of

# Form nộp đơn: là applicationUrl, không phải trang giới thiệu học bổng
FORM = re.compile(
    r"(^|\.)(forms?|docs\.google|jotform|typeform|gateway-to|apply|portal)\b|smapply|submittable|tfaforms"
)
SUBPAGE = re.compile(
    r"eligib|deadline|key dates|important dates|timeline|how to apply|apply for|"
    r"requirement|benefit|coverage|faq",
    re.IGNORECASE,
)
MAX_SUBPAGES = 2
WORD = re.compile(r"[a-z]{4,}")
# Từ chung trong tên học bổng, không chỉ ra đơn vị nào
COMMON = {
    "scholarship", "scholarships", "international", "university", "global", "program", "programme",
    "fully", "funded", "students", "study", "institute", "research",
}  # fmt: skip
LABEL = re.compile(r"official|^(## |### )?website\b", re.IGNORECASE)
LINK = re.compile(r"\[([^\]]*)\]\((https?://[^)\s]+)\)")


def is_form(url: str) -> bool:
    return bool(FORM.search(host_of(url)))


def name_matches(url: str, title: str) -> bool:
    """Một từ riêng trong tên học bổng / đơn vị cấp nằm trong tên miền (vd "UNITAR" ↔ unitar.org)."""
    words = set(WORD.findall(title.lower())) - COMMON
    return any(word in host_of(url) for word in words)


def labelled_links(text: str) -> set[str]:
    """Link nằm ở dòng có chữ "official" hoặc ngay dưới mục "Website" của bài gốc."""
    found, under_website = set(), 0
    for line in text.splitlines():
        targets = [target for _, target in LINK.findall(line)]
        if LABEL.search(LINK.sub("", line)):
            under_website = 3
        if targets and under_website:
            found.update(targets)
            under_website = 0
        under_website = max(under_website - 1, 0)
    return found


def choose_official(links: list[dict], title: str, text: str = "") -> dict | None:
    labelled = labelled_links(text)
    scored = []
    for link in links:
        reasons = list(link["reasons"])
        if link["url"] in labelled:
            reasons += ["nằm ở mục Website / Official"] * 2
        if name_matches(link["url"], title):
            reasons.append("tên miền khớp tên học bổng")
        if reasons and not is_form(link["url"]):
            scored.append({**link, "reasons": reasons})
    # max ổn định: cùng số căn cứ thì lấy link đứng trước
    return max(scored, key=lambda link: len(link["reasons"]), default=None)


def subpages(text: str, url: str) -> list[str]:
    """Trang con được link trực tiếp nói về điều kiện, hạn nộp, cách nộp: cùng host, tối đa MAX_SUBPAGES."""
    found = []
    for label, target in LINK.findall(text):
        target = urldefrag(target)[0]
        same = host_of(target) == host_of(url) and target.rstrip("/") != urldefrag(url)[0].rstrip("/")
        is_file = re.search(r"\.(pdf|docx?|xlsx?|zip)$", urlsplit(target).path, re.IGNORECASE)
        if same and not is_file and SUBPAGE.search(label) and target not in found:
            found.append(target)
    return found[:MAX_SUBPAGES]
