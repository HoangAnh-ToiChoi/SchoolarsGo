"""Sinh câu trả lời: model viết, code sửa cách trích nguồn, chặn link lạ và ghi số học bổng chưa kể."""

import re
from collections.abc import AsyncIterator, Callable
from datetime import date

from chatbot.data.open_filter import vn_today
from chatbot.llm.citations import REPEATED, CitationRewriter
from chatbot.llm.client import ChatModel
from chatbot.llm.prompt import answer_messages
from chatbot.llm.source_guard import AddressGuard, trusted_contacts
from chatbot.schemas.chat import ChatRequest, NumberedDoc

CITED = re.compile(r"\[(\d+)\]")
# Từ ba học bổng trở lên mới là câu trả lời dạng danh sách
MIN_LISTED = 3


def rest_note(answer: str, docs: list[NumberedDoc]) -> str:
    """Số học bổng khớp mà câu trả lời chưa kể. Code đếm: model hay quên hoặc đếm sai."""
    total = max((doc.matchTotal or 0 for doc in docs), default=0)
    matched = {doc.n for doc in docs if doc.matchTotal}
    listed = len({int(n) for n in CITED.findall(answer)} & matched)
    if listed < MIN_LISTED or total <= listed:
        return ""
    return (
        f"\n\nCòn {total - listed} học bổng khác khớp điều kiện. "
        "Bạn cho mình biết thêm nước, bậc học hoặc ngành để lọc tiếp nhé."
    )


def make_complete(
    chat: ChatModel, today: Callable[[], date] = vn_today
) -> Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]:
    async def complete(request: ChatRequest, docs: list[NumberedDoc]) -> AsyncIterator[str]:
        rewriter, guard = CitationRewriter(), AddressGuard(trusted_contacts(request.message, docs))
        parts: list[str] = []
        async for token in chat.stream(answer_messages(request, docs, today())):
            text = REPEATED.sub(r"\1", guard.feed(rewriter.feed(token)))
            if text:
                parts.append(text)
                yield text
        rest = REPEATED.sub(r"\1", guard.feed(rewriter.flush()) + guard.flush())
        rest += rest_note("".join(parts) + rest, docs)
        if rest:
            yield rest

    return complete
