from typing import TypedDict

from chatbot.deps import Doc, Understanding
from chatbot.schemas import ChatRequest


class ChatState(TypedDict, total=False):
    request: ChatRequest
    understanding: Understanding
    # sql và rag ghi hai khóa riêng nên chạy song song (câu lai) không cần reducer
    sqlDocs: list[Doc]
    ragDocs: list[Doc]
    # Câu mẫu của greeting / outOfScope: có thì generate phát nguyên câu, không gọi LLM
    reply: str
