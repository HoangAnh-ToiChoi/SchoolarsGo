from chatbot.graph.build import stream_events
from chatbot.graph.chat_queue import ChatQueue
from chatbot.schemas.chat import ChatRequest


async def collect(graph, message: str, **fields) -> list[dict]:
    queue = ChatQueue(max_waiting=3)
    ticket = queue.join()
    request = ChatRequest(message=message, **fields)
    return [item async for item in stream_events(graph, request, queue, ticket)]


def shape(events: list[dict]) -> list[str]:
    """Rút chuỗi sự kiện còn tên (step thì kèm tên bước), gộp các token liền nhau thành một."""
    names: list[str] = []
    for item in events:
        name = item["event"] if item["event"] != "step" else f"step:{item['data']}"
        if not (name == "token" and names and names[-1] == "token"):
            names.append(name)
    return names
