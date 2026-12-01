from collections.abc import Awaitable, Callable

from fastapi import Request, Response

from app.errors import ApiError, error_response
from app.schemas import MAX_ITEMS

Handler = Callable[[Request], Awaitable[Response]]


def ensure_item_count(count: int) -> None:
    if count > MAX_ITEMS:
        raise ApiError(413, "TOO_MANY_ITEMS", f"Tối đa {MAX_ITEMS} mục mỗi lần gọi")


def body_limit(max_bytes: int) -> Callable[[Request, Handler], Awaitable[Response]]:
    async def middleware(request: Request, call_next: Handler) -> Response:
        length = request.headers.get("content-length", "")
        if length.isdigit() and int(length) > max_bytes:
            return error_response(413, "PAYLOAD_TOO_LARGE", f"Body vượt quá {max_bytes} byte")
        return await call_next(request)

    return middleware
