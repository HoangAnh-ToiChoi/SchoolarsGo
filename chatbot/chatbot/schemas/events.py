"""Nơi duy nhất định nghĩa sự kiện SSE và mã lỗi chatbot. Express / FE đọc đúng các tên này."""

from typing import Any

EVENT_NAMES = ("mode", "queue", "step", "token", "sources", "metrics", "done", "error")


def event(name: str, data: Any) -> dict[str, Any]:
    return {"event": name, "data": data}


class ErrorCode:
    UNAUTHORIZED = "UNAUTHORIZED"
    INVALID_REQUEST = "INVALID_REQUEST"
    PAYLOAD_TOO_LARGE = "PAYLOAD_TOO_LARGE"
    QUEUE_FULL = "CHATBOT_QUEUE_FULL"
    INTERNAL = "INTERNAL_ERROR"
    # Lỗi giữa lúc stream: thành sự kiện error, không thành JSON
    STREAM = "CHATBOT_INTERNAL"
    # LLM hết hạn mức trước chữ đầu tiên: Express chuyển chế độ cơ bản
    LLM_LIMITED = "CHATBOT_LLM_LIMITED"


MESSAGES = {
    ErrorCode.UNAUTHORIZED: "Thiếu hoặc sai chữ ký",
    ErrorCode.INVALID_REQUEST: "Request sai định dạng",
    ErrorCode.PAYLOAD_TOO_LARGE: "Request quá lớn",
    ErrorCode.QUEUE_FULL: "Hàng đợi đã đầy",
    ErrorCode.INTERNAL: "Lỗi phía chatbot",
    ErrorCode.STREAM: "Lỗi khi tạo câu trả lời",
    ErrorCode.LLM_LIMITED: "Trợ lý AI tạm hết hạn mức",
}


def stream_error(code: str = ErrorCode.STREAM) -> dict[str, Any]:
    return event("error", {"code": code, "message": MESSAGES[code]})
