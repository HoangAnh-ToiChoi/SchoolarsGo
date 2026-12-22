"""HTML → văn bản có tiêu đề mục (`## …`), gạch đầu dòng và link `[chữ](url)`, để trích và kiểm câu trích.

Chỉ lấy vùng nội dung (<article> hoặc <main> dài nhất nếu đủ lớn, không thì cả trang), bỏ menu, chân
trang, script, form.
"""

import re
import unicodedata
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

SKIP = {
    "nav",
    "footer",
    "aside",
    "script",
    "style",
    "form",
    "noscript",
    "svg",
    "button",
    "iframe",
    "template",
}

BLOCKS = {
    "p",
    "div",
    "section",
    "li",
    "tr",
    "table",
    "ul",
    "ol",
    "blockquote",
    "dt",
    "dd",
    "header",
    "details",
}
HEADINGS = {f"h{level}": "#" * level for level in range(1, 7)}
REGIONS = {"article", "main"}
# Vùng nội dung phải chiếm phần lớn trang: vài trang dùng <article> cho ô "bài liên quan"
MIN_SHARE = 0.3


class TextParser(HTMLParser):
    def __init__(self, base: str) -> None:
        super().__init__(convert_charrefs=True)
        self._base = base
        self._parts: list[str] = []
        self._skip = 0
        self._href: list[tuple[int, str]] = []
        self._regions: list[int] = []
        self.regions: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag in SKIP:
            self._skip += 1
        if self._skip:
            return
        if tag in HEADINGS:
            self._parts.append(f"\n{HEADINGS[tag]} ")
        elif tag == "li":
            self._parts.append("\n- ")
        elif tag in BLOCKS or tag == "br":
            self._parts.append("\n")
        elif tag in ("td", "th"):
            self._parts.append(" | ")
        elif tag == "a":
            self._href.append((len(self._parts), dict(attrs).get("href") or ""))
        if tag in REGIONS:
            self._regions.append(len(self._parts))

    def handle_endtag(self, tag):
        if tag in SKIP:
            self._skip = max(self._skip - 1, 0)
            return
        if self._skip:
            return
        if tag == "a" and self._href:
            start, href = self._href.pop()
            text = " ".join("".join(self._parts[start:]).split())
            if text and href.startswith(("http", "/")):
                self._parts[start:] = [f"[{text}]({self._absolute(href)})"]
        elif tag in HEADINGS or tag in BLOCKS:
            self._parts.append("\n")
        if tag in REGIONS and self._regions:
            self.regions.append("".join(self._parts[self._regions.pop() :]))

    def handle_data(self, data):
        if not self._skip:
            self._parts.append(re.sub(r"\s+", " ", data))

    def _absolute(self, href: str) -> str:
        try:
            return urljoin(self._base, href)
        except ValueError:
            return ""

    def whole(self) -> str:
        return "".join(self._parts)


def tidy(text: str) -> str:
    # Dấu ngắt mềm và khoảng trắng rộng 0 không nhìn thấy nhưng làm hỏng so khớp nguyên văn
    text = re.sub("[\u00ad\u200b\ufeff]", "", text)
    lines = (" ".join(line.split()) for line in text.split("\n"))
    return "\n".join(line for line in lines if line.strip("-#| "))


def page_text(html: str, url: str) -> str:
    parser = TextParser(url)
    parser.feed(html)
    parser.close()
    region, whole = max((tidy(part) for part in parser.regions), key=len, default=""), tidy(parser.whole())
    return region if len(region) >= MIN_SHARE * len(whole) else whole


def pdf_text(path: Path) -> str:
    # Chỉ máy làm giàu dữ liệu cần: chatbot đang chạy không đọc PDF
    from pypdf import PdfReader

    return tidy("\n".join(page.extract_text() or "" for page in PdfReader(path).pages))


def plain(text: str) -> str:
    """Bỏ ký hiệu tiêu đề và URL của link, gộp khoảng trắng: dạng dùng để so câu trích nguyên văn."""
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    return " ".join(re.sub(r"(?m)^(#+|-) ", "", text).replace("|", " ").split())


# Chữ Nhật và chữ Hán viết liền không cách: mỗi chữ là một từ, để so được câu trích nằm giữa dòng
CJK = "\u3040-\u30ff\u3400-\u9fff"
WORD = re.compile(rf"[£$€¥%{CJK}]|[^\W_{CJK}]+(?:[.,'][^\W_{CJK}]+)*")


def words(text: str) -> str:
    """Chuỗi từ và số để so câu trích: bỏ khác biệt về dấu nháy cong, dấu câu, ngắt dòng, hoa thường.

    Thứ tự từ vẫn phải y nguyên. Có khoảng trắng hai đầu để không khớp giữa chừng một từ.
    """
    text = unicodedata.normalize("NFKC", plain(text)).replace("’", "'").replace("‘", "'")
    return f" {' '.join(WORD.findall(text.casefold()))} "
