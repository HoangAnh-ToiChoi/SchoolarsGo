from chatbot.graph.state import ChatState

GREETING_REPLY = (
    "Chào bạn! Mình là trợ lý học bổng của ScholarsGo. Bạn muốn hỏi về học bổng hay hồ sơ du học nào?"
)
OUT_OF_SCOPE_REPLY = (
    "Mình chỉ trả lời được câu hỏi về học bổng và du học (điều kiện, hạn nộp, hồ sơ, IELTS, visa…). "
    "Bạn thử hỏi lại theo hướng đó nhé."
)


def greeting_node(state: ChatState) -> dict:
    return {"reply": GREETING_REPLY}


def out_of_scope_node(state: ChatState) -> dict:
    return {"reply": OUT_OF_SCOPE_REPLY}
