from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.errors import ApiError, error_response
from app.schemas import MAX_ITEMS


def ensure_item_count(count: int) -> None:
    if count > MAX_ITEMS:
        raise ApiError(413, "TOO_MANY_ITEMS", f"Tối đa {MAX_ITEMS} mục mỗi lần gọi")


class BodyLimitMiddleware:
    """Middleware ASGI thuần: đếm byte lúc nhận body nên chặn được cả chunked (không có Content-Length).

    FastAPI đổi mọi exception khi đọc body thành 400, nên 413 được gửi thẳng qua `send`,
    các lần `receive` sau đó trả http.disconnect và response của ứng dụng bị bỏ.
    """

    def __init__(self, app: ASGIApp, max_bytes: int) -> None:
        self._app = app
        self._max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return
        state = _BodyState()
        if self._declared_length(scope) > self._max_bytes:
            await self._reject(send, state)
            return
        await self._app(scope, self._counting_receive(receive, send, state), self._guarded_send(send, state))

    @staticmethod
    def _declared_length(scope: Scope) -> int:
        for name, value in scope["headers"]:
            if name == b"content-length" and value.isdigit():
                return int(value)
        return 0

    async def _reject(self, send: Send, state: "_BodyState") -> None:
        state.rejected = True
        if state.app_started:
            return
        response = error_response(413, "PAYLOAD_TOO_LARGE", f"Body vượt quá {self._max_bytes} byte")
        await response({"type": "http"}, _no_receive, send)

    def _counting_receive(self, receive: Receive, send: Send, state: "_BodyState") -> Receive:
        async def counting() -> Message:
            if state.rejected:
                return {"type": "http.disconnect"}
            message = await receive()
            if message["type"] != "http.request":
                return message
            state.received += len(message.get("body", b""))
            if state.received > self._max_bytes:
                await self._reject(send, state)
                return {"type": "http.disconnect"}
            return message

        return counting

    @staticmethod
    def _guarded_send(send: Send, state: "_BodyState") -> Send:
        async def guarded(message: Message) -> None:
            if state.rejected:
                return
            if message["type"] == "http.response.start":
                state.app_started = True
            await send(message)

        return guarded


class _BodyState:
    def __init__(self) -> None:
        self.received = 0
        self.rejected = False
        self.app_started = False


async def _no_receive() -> Message:
    return {"type": "http.disconnect"}
