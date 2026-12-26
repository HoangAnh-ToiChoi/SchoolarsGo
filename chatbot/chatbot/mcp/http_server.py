"""Chạy MCP server qua HTTP cho cloudflared (spec 4.1, 4.5). Chỉ nghe loopback, chỉ có đường dẫn /mcp."""

import socket

import anyio
import uvicorn
from mcp.server import MCPServer
from mcp.server.transport_security import RequestBodyLimitMiddleware
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from chatbot.mcp.log import log_listening

HOST, PATH = "127.0.0.1", "/mcp"
MAX_BODY = 64 * 1024
# Tổng thời gian nhận body: gửi nhỏ giọt cũng không kéo dài được
BODY_SECONDS = 5
# Dài hơn lúc chờ (5) cộng lúc chạy (10) của một lượt gọi; chỉ chạm tới khi có request treo
REQUEST_SECONDS = 30
# Mỗi request giữ tối đa 64 KB body
MAX_REQUESTS = 100
STOP_SECONDS = 5


def _refusal(status: int, message: str) -> JSONResponse:
    error = {"jsonrpc": "2.0", "id": None, "error": {"code": -32000, "message": message}}
    return JSONResponse(error, status_code=status, headers={"connection": "close"})


class RequestGuard:
    """Trần số request cùng lúc, kích thước body và thời gian, đứng trước mọi xử lý của SDK."""

    def __init__(
        self,
        app: ASGIApp,
        requests: int = MAX_REQUESTS,
        body_seconds: float = BODY_SECONDS,
        seconds: float = REQUEST_SECONDS,
    ) -> None:
        self._app, self._free = app, requests
        self._body_seconds, self._seconds = body_seconds, seconds

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return
        if not self._free:
            await _refusal(503, "Máy chủ đang bận. Hãy thử lại sau vài giây.")(scope, receive, send)
            return

        self._free -= 1
        try:
            await self._limited(scope, receive, send)
        finally:
            self._free += 1

    async def _limited(self, scope: Scope, receive: Receive, send: Send) -> None:
        body_done = answered = False

        async def watched_send(message: Message) -> None:
            nonlocal answered
            answered = True
            await send(message)

        with anyio.move_on_after(self._body_seconds) as limit:

            async def with_body(scope: Scope, receive: Receive, send: Send) -> None:
                nonlocal body_done
                body_done = True
                limit.deadline = anyio.current_time() + self._seconds
                await self._app(scope, receive, send)

            await RequestBodyLimitMiddleware(with_body, MAX_BODY)(scope, receive, watched_send)

        if limit.cancelled_caught and not answered:
            status, what = (503, "Xử lý quá lâu") if body_done else (408, "Gửi dữ liệu quá chậm")
            await _refusal(status, f"{what}. Hãy thử lại sau.")(scope, receive, send)


def build_app(server: MCPServer) -> ASGIApp:
    # host là loopback nên SDK tự bật kiểm tra Host và Origin. Quick tunnel không hỗ trợ SSE: trả JSON một lần
    app = server.streamable_http_app(
        streamable_http_path=PATH,
        json_response=True,
        json_cancel_on_disconnect=True,
        stateless_http=True,
        max_request_body_size=MAX_BODY,
        host=HOST,
    )
    # /mcp/ phải là 404, không chuyển hướng kèm địa chỉ nội bộ
    app.router.redirect_slashes = False
    return RequestGuard(app)


def build_uvicorn(app: ASGIApp) -> uvicorn.Server:
    config = uvicorn.Config(
        app,
        # h11 có trần cho phần header, httptools thì không
        http="h11",
        ws="none",
        lifespan="on",
        # Giữ log.py: log truy cập của uvicorn có query string và IP
        log_config=None,
        access_log=False,
        proxy_headers=False,
        server_header=False,
        timeout_graceful_shutdown=STOP_SECONDS,
    )
    return uvicorn.Server(config)


def serve(server: MCPServer, port: int) -> None:
    try:
        listener = socket.create_server((HOST, port))
    except (OSError, OverflowError):
        raise SystemExit(f"Không mở được cổng {port} (đang có chương trình khác dùng, hoặc sai số)") from None
    with listener:
        log_listening(f"http://{HOST}:{listener.getsockname()[1]}{PATH}")
        build_uvicorn(build_app(server)).run(sockets=[listener])
