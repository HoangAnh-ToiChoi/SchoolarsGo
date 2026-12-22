from collections.abc import AsyncIterator, Callable

from chatbot.llm.citations import CitationRewriter
from chatbot.llm.client import ChatModel
from chatbot.llm.prompt import answer_messages
from chatbot.schemas.chat import ChatRequest, NumberedDoc


def make_complete(chat: ChatModel) -> Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]:
    async def complete(request: ChatRequest, docs: list[NumberedDoc]) -> AsyncIterator[str]:
        # Model nhỏ đôi khi chép thẻ <source n="1"> vào câu trả lời thay vì [1]: FE chỉ hiểu [n]
        rewriter = CitationRewriter()
        async for token in chat.stream(answer_messages(request, docs)):
            text = rewriter.feed(token)
            if text:
                yield text
        rest = rewriter.flush()
        if rest:
            yield rest

    return complete
