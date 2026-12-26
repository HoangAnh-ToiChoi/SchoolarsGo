"""Đưa mọi kiểu trích nguồn model viết ra về [n] ngay khi stream (prompt yêu cầu [n], FE chỉ hiểu [n]).

Đã gặp: chép lại thẻ <source n="1">, viết 【1】 hay 【1†L3-L5】 (thói quen của gpt-oss), gộp [1, 2].
"""

import re

OPEN_TAG = re.compile(r'<source\s+n="(\d+)"[^>]*>')
OPEN_PREFIX = "<source"
CLOSE_TAG = "</source>"
# Đoạn bắt đầu bằng "<source" dài hơn mức này mà chưa đóng thì không phải thẻ: trả lại nguyên văn
MAX_TAG_CHARS = 200
WIDE = re.compile(r"【\s*(\d+)[^【】]*】")
MANY = re.compile(r"\[\s*(\d+(?:\s*[,;]\s*\d+)+)\s*\]")
MANY_PREFIX = re.compile(r"\[[\d\s,;]*")
MAX_CITATION_CHARS = 60
MARKS = re.compile(r"[<【\[]")
REPEATED = re.compile(r"(\[\d+\])(?:\s*\1)+")


def _may_become_tag(text: str) -> bool:
    if ">" in text or len(text) > MAX_TAG_CHARS:
        return False
    return CLOSE_TAG.startswith(text) or OPEN_PREFIX.startswith(text) or text.startswith(OPEN_PREFIX)


def _may_become_citation(text: str) -> bool:
    if len(text) > MAX_CITATION_CHARS:
        return False
    return ("】" not in text and text[0] == "【") or bool(MANY_PREFIX.fullmatch(text))


def _rewrite(text: str) -> tuple[str, int] | None:
    """(chữ thay thế, số ký tự đã đọc) khi `text` mở đầu bằng một kiểu trích nguồn đã đủ."""
    if opened := OPEN_TAG.match(text) or WIDE.match(text):
        return f"[{opened.group(1)}]", opened.end()
    if text.startswith(CLOSE_TAG):
        return "", len(CLOSE_TAG)
    if many := MANY.match(text):
        return "".join(f"[{n}]" for n in re.findall(r"\d+", many.group(1))), many.end()
    return None


class CitationRewriter:
    """Token đến từng mảnh ("<", "source", ' n="1">'): giữ lại phần có thể thành thẻ tới khi quyết được."""

    def __init__(self) -> None:
        self._pending = ""

    def feed(self, token: str) -> str:
        text = self._pending + token
        self._pending = ""
        out: list[str] = []
        while text:
            mark = MARKS.search(text)
            if not mark:
                out.append(text)
                break
            out.append(text[: mark.start()])
            text = text[mark.start() :]
            if done := _rewrite(text):
                out.append(done[0])
                text = text[done[1] :]
            elif _may_become_tag(text) or _may_become_citation(text):
                self._pending = text
                break
            else:
                out.append(text[0])
                text = text[1:]
        return "".join(out)

    def flush(self) -> str:
        rest, self._pending = self._pending, ""
        return rest
