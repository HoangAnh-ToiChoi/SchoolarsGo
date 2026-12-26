import hashlib
import hmac
import re
from collections.abc import Mapping

from chatbot.api.errors import ApiError
from chatbot.schemas.events import ErrorCode

TIMESTAMP = re.compile(r"\d{1,12}", re.ASCII)
MAX_USER_ID_CHARS = 64


def sign(key: str, timestamp: str, user_id: str, body: bytes) -> str:
    """x-signature = hex(HMAC-SHA256(key, "timestamp.userId.sha256hex(body)")). Express ký cùng công thức."""
    body_digest = hashlib.sha256(body).hexdigest()
    message = f"{timestamp}.{user_id}.{body_digest}".encode()
    return hmac.new(key.encode(), message, hashlib.sha256).hexdigest()


def check_signature_headers(headers: Mapping[str, str], now: float, max_skew: int) -> None:
    """Kiểm dạng header + độ lệch thời gian, chưa cần body. Sai, thiếu hay quá hạn đều 401."""
    timestamp = headers.get("x-timestamp", "")
    user_id = headers.get("x-user-id", "")
    valid_user = 0 < len(user_id) <= MAX_USER_ID_CHARS
    if not (headers.get("x-signature") and valid_user and TIMESTAMP.fullmatch(timestamp)):
        raise ApiError(401, ErrorCode.UNAUTHORIZED)
    # Chữ ký cũ hơn 60 s bị từ chối: request bắt được trên đường đi không gửi lại được về sau
    if abs(now - int(timestamp)) > max_skew:
        raise ApiError(401, ErrorCode.UNAUTHORIZED, "Chữ ký đã hết hạn")


def verify_signature(key: str, headers: Mapping[str, str], body: bytes, now: float, max_skew: int) -> str:
    """Trả về user id đã được ký. Sai, thiếu hay quá hạn đều 401 để không lộ chi tiết cho người dò."""
    check_signature_headers(headers, now, max_skew)
    timestamp = headers["x-timestamp"]
    signature = headers["x-signature"]
    user_id = headers["x-user-id"]
    expected = sign(key, timestamp, user_id, body)
    # So bằng bytes: compare_digest trên str có ký tự ngoài ASCII sẽ ném TypeError (thành 500)
    if not hmac.compare_digest(signature.encode(), expected.encode()):
        raise ApiError(401, ErrorCode.UNAUTHORIZED)
    return user_id
