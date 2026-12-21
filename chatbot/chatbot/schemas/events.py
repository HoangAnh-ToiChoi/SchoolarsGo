"""Nơi duy nhất định nghĩa sự kiện SSE và mã lỗi chatbot. Express / FE đọc đúng các tên này."""

from typing import Any

EVENT_NAMES = ("mode", "queue", "step", "token", "sources", "done", "error")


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


MESSAGES = {
    ErrorCode.UNAUTHORIZED: "Thiếu hoặc sai chữ ký",
    ErrorCode.INVALID_REQUEST: "Request sai định dạng",
    ErrorCode.PAYLOAD_TOO_LARGE: "Request quá lớn",
    ErrorCode.QUEUE_FULL: "Hàng đợi đã đầy",
    ErrorCode.INTERNAL: "Lỗi phía chatbot",
    ErrorCode.STREAM: "Lỗi khi tạo câu trả lời",
}


def stream_error() -> dict[str, Any]:
    return event("error", {"code": ErrorCode.STREAM, "message": MESSAGES[ErrorCode.STREAM]})
