from collections.abc import AsyncIterator, Callable

from chatbot.llm.client import ChatModel
from chatbot.llm.prompt import answer_messages
from chatbot.schemas.chat import ChatRequest, NumberedDoc


def make_complete(chat: ChatModel) -> Callable[[ChatRequest, list[NumberedDoc]], AsyncIterator[str]]:
    async def complete(request: ChatRequest, docs: list[NumberedDoc]) -> AsyncIterator[str]:
        async for token in chat.stream(answer_messages(request, docs)):
            yield token

    return complete
