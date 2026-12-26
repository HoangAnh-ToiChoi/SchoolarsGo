"""Tìm link trang chính thức trong trang nguồn. Kết quả chỉ là ứng viên cho người duyệt, chưa được xác nhận.

Nội dung trang là dữ liệu không tin cậy: chỉ đọc thẻ <a>, không chạy script, không mở link tìm được.
"""

import re
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

from chatbot.crawl.fetch import host_of

SKIP_TAGS = {"nav", "header", "footer", "aside", "script", "style", "form"}
MAX_TEXT = 80
MAX_CANDIDATES = 5
# Mạng xã hội, quảng cáo, rút gọn link và các trang tổng hợp học bổng: không phải trang chính thức
NOT_OFFICIAL = re.compile(
    r"(^|\.)(facebook|fb|twitter|x|linkedin|instagram|youtube|youtu|pinterest|reddit|tiktok|t|telegram|wa|whatsapp|"
    r"google|googletagmanager|gravatar|wordpress|bit|tinyurl|addtoany|flipboard|threads|discord)\.(com|me|be|ly|org|net)$"
    r"|scholarship(s)?(roar|corner|region|4dev|positions|portal|s?ads)|scholars4dev|opportunit|(^|\.)amazon\."
)
# Link giới thiệu có hoa hồng và trang cá nhân tác giả
ADVERT = re.compile(
    r"/ref/\d+|[?&](aff|affiliate|ref|a)=|^https?://(affiliates?[-.]|orcid\.)|/profile/", re.IGNORECASE
)
OFFICIAL_TEXT = re.compile(r"\bofficial\b", re.IGNORECASE)
APPLY_TEXT = re.compile(r"\bappl(y|ication)\b|\bregister\b", re.IGNORECASE)
INSTITUTION = re.compile(r"\.(edu|gov|int|mil)(\.[a-z]{2})?$|\.(ac|gob|gouv|gc|go)\.[a-z]{2}$|\.europa\.eu$")


class LinkParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[tuple[str, str]] = []
        self._skipped: list[str] = []
        self._href: str | None = None
        self._text: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag in SKIP_TAGS:
            self._skipped.append(tag)
        elif tag == "a" and not self._skipped:
            self._close()
            self._href = dict(attrs).get("href")

    def handle_endtag(self, tag):
        if tag in SKIP_TAGS and tag in self._skipped:
            while self._skipped.pop() != tag:
                pass
        elif tag == "a":
            self._close()

    def handle_data(self, data):
        if self._href is not None and not self._skipped:
            self._text.append(data)

    def _close(self) -> None:
        if self._href:
            self.links.append((self._href.strip(), " ".join("".join(self._text).split())[:MAX_TEXT]))
        self._href, self._text = None, []


def official_candidates(html: str, page_url: str) -> list[dict]:
    """Link ra ngoài, xếp theo số căn cứ: chữ "official", chữ "apply", tên miền trường / cơ quan nhà nước."""
    parser = LinkParser()
    parser.feed(html)
    found: dict[str, dict] = {}
    for href, text in parser.links:
        try:
            url = urljoin(page_url, href)
            host = host_of(url)
            scheme = urlsplit(url).scheme
        except ValueError:
            continue
        if (
            scheme not in ("http", "https")
            or not host
            or host == host_of(page_url)
            or NOT_OFFICIAL.search(host)
            or ADVERT.search(url)
        ):
            continue
        reasons = []
        if OFFICIAL_TEXT.search(text):
            reasons.append("chữ official")
        if APPLY_TEXT.search(text):
            reasons.append("chữ apply")
        if INSTITUTION.search(host):
            reasons.append("tên miền trường / cơ quan")
        old = found.get(url)
        if old is None:
            found[url] = {"url": url, "text": text, "reasons": reasons}
        elif len(reasons) > len(old["reasons"]):
            old |= {"text": text, "reasons": reasons}
    # sorted ổn định: cùng số căn cứ thì giữ thứ tự xuất hiện trong trang
    return sorted(found.values(), key=lambda link: -len(link["reasons"]))[:MAX_CANDIDATES]
