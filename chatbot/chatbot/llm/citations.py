"""Đổi thẻ <source n="k"> model chép lại trong câu trả lời thành [k] ngay khi stream (prompt yêu cầu [n])."""

import re

OPEN_TAG = re.compile(r'<source\s+n="(\d+)"[^>]*>')
OPEN_PREFIX = "<source"
CLOSE_TAG = "</source>"
# Đoạn bắt đầu bằng "<source" dài hơn mức này mà chưa đóng thì không phải thẻ: trả lại nguyên văn
MAX_TAG_CHARS = 200


def _may_become_tag(text: str) -> bool:
    if ">" in text or len(text) > MAX_TAG_CHARS:
        return False
    return CLOSE_TAG.startswith(text) or OPEN_PREFIX.startswith(text) or text.startswith(OPEN_PREFIX)


class CitationRewriter:
    """Token đến từng mảnh ("<", "source", ' n="1">'): giữ lại phần có thể thành thẻ tới khi quyết được."""

    def __init__(self) -> None:
        self._pending = ""

    def feed(self, token: str) -> str:
        text = self._pending + token
        self._pending = ""
        out: list[str] = []
        while text:
            start = text.find("<")
            if start < 0:
                out.append(text)
                break
            out.append(text[:start])
            text = text[start:]
            opened = OPEN_TAG.match(text)
            if opened:
                out.append(f"[{opened.group(1)}]")
                text = text[opened.end() :]
            elif text.startswith(CLOSE_TAG):
                text = text[len(CLOSE_TAG) :]
            elif _may_become_tag(text):
                self._pending = text
                break
            else:
                out.append("<")
                text = text[1:]
        return "".join(out)

    def flush(self) -> str:
        rest, self._pending = self._pending, ""
        return rest
