"""Sinh câu trả lời: model viết, code sửa từng dòng (trích nguồn, link lạ, ngày lạ) và ghi phần còn thiếu.

Dòng nào đủ chữ mới gửi đi: sửa giữa dòng thì phải biết cả dòng. Đo 24/12 trên 50 câu dev, chữ của một câu trả
lời về hết trong 52 ms (p50), 270 ms (p95), nên người dùng không thấy khác.
"""

import logging
import re
from collections.abc import AsyncIterator, Callable
from datetime import date

from chatbot.data.open_filter import vn_today
from chatbot.llm.answer_fixes import CITED, fix_line, is_item, repeats_link, whole_links
from chatbot.llm.answer_language import asks_in_vietnamese, facts_only, is_vietnamese
from chatbot.llm.answer_notes import notes
from chatbot.llm.citations import REPEATED, CitationRewriter
from chatbot.llm.client import ChatModel
from chatbot.llm.day_check import known_days, without_unknown_days
from chatbot.llm.list_lines import list_answer
from chatbot.llm.list_opening import opening
from chatbot.llm.prompt import answer_messages
from chatbot.llm.source_guard import clean_contacts, trusted_contacts
from chatbot.llm.unsafe_lines import asks_about_scams, without_unsafe
from chatbot.schemas.chat import ChatRequest, NumberedDoc
from chatbot.telemetry.metrics import record_answer_by

logger = logging.getLogger("scholarsgo.chatbot")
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


async def written_lines(
    chat: ChatModel, request: ChatRequest, docs: list[NumberedDoc], today: date
) -> AsyncIterator[str]:
    """Từng dòng model viết. Mấy dòng đầu sai ngôn ngữ thì bỏ cả câu, viết lại từ riêng các dòng dữ kiện."""
    held, is_right = "", None if asks_in_vietnamese(request.message) else True
    async for line in whole_lines(chat.stream(answer_messages(request, docs, today))):
        if is_right:
            yield line
            continue
        held += line
        if is_right is None and (is_right := is_vietnamese(held, docs)):
            for kept in held.splitlines(keepends=True):
                yield kept
    if is_right is None and (is_right := is_vietnamese(held, docs, is_whole=True)):
        for kept in held.splitlines(keepends=True):
            yield kept
    if not is_right:
        logger.warning("Câu trả lời sai ngôn ngữ, viết lại từ các dòng dữ kiện")
        checked = [facts_only(doc) for doc in docs]
        async for line in whole_lines(chat.stream(answer_messages(request, checked, today))):
            yield line


def make_complete(
    chat: ChatModel, today: Callable[[], date] = vn_today
) -> Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]:
    async def complete(request: ChatRequest, docs: list[NumberedDoc]) -> AsyncIterator[str]:
        # Câu do code viết đều bằng tiếng Việt: hỏi tiếng Anh thì để model viết cả câu trả lời
        speaks_vietnamese = asks_in_vietnamese(request.message)
        if speaks_vietnamese and (ready := list_answer(request.message, docs, today())):
            # Cả câu do code viết từ dữ liệu, bước này không gọi model
            record_answer_by("code")
            for word in WORDS.findall(ready):
                yield word
            return

        record_answer_by("llm")
        trusted = trusted_contacts(request.message, docs)
        about_scams = asks_about_scams(request.message)
        days = known_days(request, docs, today())

        def cleaned(line: str) -> str:
            line = whole_links(without_unsafe(REPEATED.sub(r"\1", line), about_scams), docs)
            line = clean_contacts(line, trusted)
            return fix_line(without_unknown_days(line, days), docs)

        lead = opening(docs) if speaks_vietnamese else ""
        answer = f"{lead}\n\n" if lead else ""
        # Chưa gửi câu mở đầu khi model chưa có chữ nào: model hỏng thì Express còn về được chế độ cơ bản
        held, skipped, is_leading = answer, "", bool(lead)
        async for line in written_lines(chat, request, docs, today()):
            for word in WORDS.findall(held):
                yield word
            held = ""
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

        if held:
            return
        # Model không kể học bổng nào thì chữ của nó là cả câu trả lời
        rest = skipped if is_leading else ""
        if speaks_vietnamese:
            rest += clean_contacts(notes(request.message, answer + rest, docs, today()), trusted)
        for word in WORDS.findall(rest):
            yield word

    return complete
