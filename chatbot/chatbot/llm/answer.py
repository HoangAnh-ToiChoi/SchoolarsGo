from collections.abc import AsyncIterator, Callable
from datetime import date

from chatbot.data.open_filter import vn_today
from chatbot.llm.citations import CitationRewriter
from chatbot.llm.client import ChatModel
from chatbot.llm.prompt import answer_messages
from chatbot.schemas.chat import ChatRequest, NumberedDoc


def make_complete(
    chat: ChatModel, today: Callable[[], date] = vn_today
) -> Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]:
    async def complete(request: ChatRequest, docs: list[NumberedDoc]) -> AsyncIterator[str]:
        rewriter = CitationRewriter()
        async for token in chat.stream(answer_messages(request, docs, today())):
            text = rewriter.feed(token)
            if text:
                yield text
        rest = rewriter.flush()
        if rest:
            yield rest

    return complete
