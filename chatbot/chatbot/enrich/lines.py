"""Đánh số dòng và link của các trang: model trỏ tới số, code lấy nguyên văn. Hết lỗi chép sai câu trích."""

import re
from dataclasses import dataclass, field

LINK = re.compile(r"\[([^\]]*)\]\((https?://[^)\s]+)\)")
MAX_PAGE_CHARS = 28_000


@dataclass
class Line:
    page: int
    text: str


@dataclass
class Source:
    """Các trang của một học bổng sau khi đánh số từ 1, liên tục qua mọi trang."""

    pages: list[dict]
    lines: list[Line] = field(default_factory=list)
    links: list[tuple[int, str, str]] = field(default_factory=list)
    prompt: str = ""

    def line(self, number: int) -> Line | None:
        return self.lines[number - 1] if 1 <= number <= len(self.lines) else None

    def kind(self, number: int) -> str:
        return self.pages[self.lines[number - 1].page]["kind"]

    def url(self, number: int) -> str:
        return self.pages[self.lines[number - 1].page]["url"]


def number_pages(pages: list[dict]) -> Source:
    source, parts = Source(pages), []
    for index, page in enumerate(pages):
        rows = []
        for raw in page["text"][:MAX_PAGE_CHARS].split("\n"):
            for anchor, url in LINK.findall(raw):
                source.links.append((index, anchor.strip(), url))
            text = LINK.sub(r"\1", raw).strip()
            if text:
                source.lines.append(Line(index, text))
                rows.append(f"{len(source.lines)}| {text}")
        body = "\n".join(rows)
        parts.append(f'<page kind="{page["kind"]}">\n{body}\n</page>')
    source.prompt = "\n\n".join(parts)
    return source
