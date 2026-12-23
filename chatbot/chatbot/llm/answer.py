"""Sinh câu trả lời: model viết, code sửa từng dòng (trích nguồn, link lạ, ngày lạ) và ghi phần còn thiếu.

Dòng nào đủ chữ mới gửi đi: sửa giữa dòng thì phải biết cả dòng. Đo 24/12 trên 50 câu dev, chữ của một câu trả
lời về hết trong 52 ms (p50), 270 ms (p95), nên người dùng không thấy khác.
"""

import re
from collections import Counter
from collections.abc import AsyncIterator, Callable
from datetime import date

from chatbot.data.open_filter import vn_today
from chatbot.llm.answer_fixes import CITED, fix_line
from chatbot.llm.citations import REPEATED, CitationRewriter
from chatbot.llm.client import ChatModel
from chatbot.llm.day_check import known_days, without_unknown_days
from chatbot.llm.prompt import answer_messages
from chatbot.llm.source_guard import clean_contacts, trusted_contacts
from chatbot.schemas.chat import ChatRequest, NumberedDoc

# Vẫn gửi từng chữ như lúc stream: giao diện và hợp đồng SSE không phải đổi
WORDS = re.compile(r"\S+\s*|\s+")
# Từ ba học bổng trở lên mới là câu trả lời dạng danh sách
MIN_LISTED = 3


def rest_note(answer: str, docs: list[NumberedDoc]) -> str:
    """Số học bổng khớp mà câu trả lời chưa kể. Code đếm: model hay quên hoặc đếm sai."""
    matched = {doc.n: doc for doc in docs if doc.totals and doc.facts}
    listed = [matched[int(n)] for n in set(CITED.findall(answer)) if int(n) in matched]
    if len(listed) < MIN_LISTED:
        return ""

    totals, seen = listed[0].totals, Counter(doc.facts.state for doc in listed)
    left = {
        "còn hạn nộp": totals.open - totals.undated - seen["open"],
        "chưa có hạn nộp đã kiểm": totals.undated - seen["unknown"] - seen["reopening"],
        "đã hết hạn kỳ này": totals.closed - seen["closed"],
    }
    parts = [f"{count} học bổng {state}" for state, count in left.items() if count > 0]
    if not parts:
        return ""
    return (
        f"\n\nNgoài ra còn {', '.join(parts)} cũng khớp điều kiện. "
        "Bạn cho mình biết thêm nước, bậc học hoặc ngành để lọc tiếp nhé."
    )


def closed_note(answer: str, docs: list[NumberedDoc]) -> str:
    """Học bổng được hỏi đã hết hạn thì người đọc phải thấy ngày đóng, dù câu hỏi chỉ hỏi về quyền lợi."""
    closed = {doc.n: doc for doc in docs if doc.named and doc.facts and doc.facts.state == "closed"}
    lines = []
    for n, doc in closed.items():
        days = [entry.date for entry in doc.facts.deadlines if entry.date and entry.kind == "scholarship"]
        day = f"{date.fromisoformat(max(days)):%d/%m/%Y}" if days else ""
        if day and day not in answer and f"[{n}]" in answer:
            lines.append(f"{doc.title} đã hết hạn nộp kỳ này từ ngày {day} [{n}].")
    return "\n\n" + "\n".join(lines) if lines else ""


async def whole_lines(tokens: AsyncIterator[str]) -> AsyncIterator[str]:
    """Từng dòng đủ chữ, còn nguyên dấu xuống dòng, đã đưa mọi kiểu trích nguồn về [n]."""
    rewriter, pending = CitationRewriter(), ""
    async for token in tokens:
        *lines, pending = (pending + rewriter.feed(token)).split("\n")
        for line in lines:
            yield f"{line}\n"
    if rest := pending + rewriter.flush():
        yield rest


def make_complete(
    chat: ChatModel, today: Callable[[], date] = vn_today
) -> Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]:
    async def complete(request: ChatRequest, docs: list[NumberedDoc]) -> AsyncIterator[str]:
        trusted = trusted_contacts(request.message, docs)
        days = known_days(request, docs, today())

        def cleaned(line: str) -> str:
            line = clean_contacts(REPEATED.sub(r"\1", line), trusted)
            return fix_line(without_unknown_days(line, days), docs)

        answer = ""
        async for line in whole_lines(chat.stream(answer_messages(request, docs, today()))):
            text = cleaned(line.rstrip("\n")) + line[len(line.rstrip("\n")) :]
            answer += text
            for word in WORDS.findall(text):
                yield word
        for word in WORDS.findall(closed_note(answer, docs) + rest_note(answer, docs)):
            yield word

    return complete
