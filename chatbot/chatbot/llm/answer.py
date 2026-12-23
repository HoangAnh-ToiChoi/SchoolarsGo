"""Sinh câu trả lời: model viết, code sửa từng dòng (trích nguồn, link lạ, ngày lạ) và ghi phần còn thiếu.

Dòng nào đủ chữ mới gửi đi: sửa giữa dòng thì phải biết cả dòng. Đo 24/12 trên 50 câu dev, chữ của một câu trả
lời về hết trong 52 ms (p50), 270 ms (p95), nên người dùng không thấy khác.
"""

import re
from collections.abc import AsyncIterator, Callable
from datetime import date

from chatbot.data.open_filter import vn_today
from chatbot.llm.answer_fixes import CITED, fix_line, is_item, repeats_link
from chatbot.llm.answer_notes import notes
from chatbot.llm.citations import REPEATED, CitationRewriter
from chatbot.llm.client import ChatModel
from chatbot.llm.day_check import known_days, without_unknown_days
from chatbot.llm.list_opening import opening
from chatbot.llm.prompt import answer_messages
from chatbot.llm.source_guard import clean_contacts, trusted_contacts
from chatbot.schemas.chat import ChatRequest, NumberedDoc

# Vẫn gửi từng chữ như lúc stream: giao diện và hợp đồng SSE không phải đổi
WORDS = re.compile(r"\S+\s*|\s+")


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

        lead = opening(docs)
        answer = f"{lead}\n\n" if lead else ""
        for word in WORDS.findall(answer):
            yield word

        skipped, is_leading = "", bool(lead)
        async for line in whole_lines(chat.stream(answer_messages(request, docs, today()))):
            text = cleaned(line.rstrip("\n")) + line[len(line.rstrip("\n")) :]
            if is_leading and not (is_item(text) or CITED.search(text)):
                # Câu mở đầu đã do code viết: model viết thêm một câu nữa thì lặp, có khi còn đếm sai
                skipped += text
                continue
            is_leading = False
            if repeats_link(text, answer):
                continue
            answer += text
            for word in WORDS.findall(text):
                yield word

        # Model không kể học bổng nào thì chữ của nó là cả câu trả lời
        rest = skipped if is_leading else ""
        rest += clean_contacts(notes(request.message, answer + rest, docs, today()), trusted)
        for word in WORDS.findall(rest):
            yield word

    return complete
