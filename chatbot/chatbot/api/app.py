import asyncio
import contextlib
import logging
import time
from collections.abc import AsyncIterator, Callable

from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse
from starlette.background import BackgroundTask

from chatbot.api.auth import check_signature_headers, verify_signature
from chatbot.api.errors import ApiError, register_errors
from chatbot.api.sse import format_sse, with_pings
from chatbot.config.settings import Settings, get_settings, require
from chatbot.factory import make_chat_deps
from chatbot.graph.build import build_graph, stream_events
from chatbot.graph.chat_queue import ChatQueue, QueueFull, Ticket
from chatbot.graph.deps import Deps
from chatbot.llm.client import LlmLimited
from chatbot.schemas.chat import ChatRequest, HealthResponse
from chatbot.schemas.events import ErrorCode, event, stream_error
from chatbot.telemetry.metrics import start_turn
from chatbot.telemetry.turn_report import turn_report

logger = logging.getLogger("scholarsgo.chatbot")

SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}


async def read_capped_body(request: Request, limit: int) -> bytes:
    """Đọc từng khúc, dừng ngay khi vượt giới hạn: request chunked không có content-length vẫn bị chặn."""
    declared = request.headers.get("content-length", "")
    if declared and (not declared.isdigit() or int(declared) > limit):
        raise ApiError(413, ErrorCode.PAYLOAD_TOO_LARGE)
    raw = bytearray()
    async for chunk in request.stream():
        raw.extend(chunk)
        if len(raw) > limit:
            raise ApiError(413, ErrorCode.PAYLOAD_TOO_LARGE)
    return bytes(raw)


async def read_signed_body(request: Request, settings: Settings, now: float) -> ChatRequest:
    # Kiểm header chữ ký + thời gian trước khi đọc body: người không có khóa không làm laptop đọc gì thêm
    check_signature_headers(request.headers, now, settings.signature_max_skew_seconds)
    raw = await read_capped_body(request, settings.max_body_bytes)
    verify_signature(settings.key, request.headers, raw, now, settings.signature_max_skew_seconds)
    return ChatRequest.model_validate_json(raw)


def create_app(
    settings: Settings, deps: Deps | None = None, clock: Callable[[], float] = time.time
) -> FastAPI:
    deps = deps or make_chat_deps(settings)
    graph = build_graph(deps)
    queue = ChatQueue(max_waiting=settings.max_waiting)
    warmer = deps.warmer
    if warmer:
        warmer.is_busy = lambda: len(queue) > 0

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if deps.on_start:
            await deps.on_start()
        task = asyncio.create_task(warmer.run()) if warmer else None
        yield
        if task:
            task.cancel()

    def warm_if_signed(request: Request) -> None:
        """Express ký /health khi có người mở trang chat. Gọi không ký (giám sát) thì không làm ấm."""
        try:
            skew = settings.signature_max_skew_seconds
            verify_signature(settings.key, request.headers, b"", clock(), skew)
        except ApiError:
            return
        warmer.request()

    app = FastAPI(
        lifespan=lifespan,
        title="ScholarsGo Chatbot",
        version="1",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    app.state.queue = queue
    register_errors(app)

    async def chat_stream(body: ChatRequest, ticket: Ticket) -> AsyncIterator[str]:
        metrics = start_turn()
        try:
            yield format_sse(event("mode", "ai"))
            async with asyncio.timeout(None) as limit:
                async for item in stream_events(graph, body, queue, ticket):
                    # Sự kiện đầu tiên không phải "queue" là lúc tới lượt chạy: bắt đầu tính giờ từ đây
                    if limit.when() is None and item["event"] != "queue":
                        limit.reschedule(asyncio.get_running_loop().time() + settings.turn_timeout_seconds)
                    metrics.observe(item)
                    if item["event"] == "done" and deps.report_turn:
                        # Trước done: Express ngừng đọc ngay khi thấy done
                        report = turn_report(metrics, deps.model, settings.rerank, settings.data_version)
                        yield format_sse(event("metrics", report))
                    yield format_sse(item)
        except Exception as exc:
            # Lỗi giữa chừng thành sự kiện error, không cắt ngang stream. Chỉ ghi loại lỗi, không ghi câu hỏi
            logger.error("chat failed: %s", type(exc).__name__)
            metrics.error_code = type(exc).__name__
            code = ErrorCode.LLM_LIMITED if isinstance(exc, LlmLimited) else ErrorCode.STREAM
            yield format_sse(stream_error(code))
        finally:
            await queue.leave(ticket)
            if warmer:
                warmer.note_chat()
            metrics.finish()
            if deps.record_turn:
                await deps.record_turn(body, metrics)

    @app.get("/health", response_model=HealthResponse)
    async def health(request: Request) -> HealthResponse:
        if warmer:
            warm_if_signed(request)
        ok = await deps.is_ready() if deps.is_ready else True
        return HealthResponse(ok=ok, queueLength=len(queue), model=deps.model)

    @app.post("/v1/chat")
    async def chat(request: Request) -> StreamingResponse:
        body = await read_signed_body(request, settings, clock())
        # Chạm trần chi phí trong ngày: Express trả lời bằng chế độ cơ bản
        if deps.is_over_limit and await deps.is_over_limit():
            raise ApiError(503, ErrorCode.LLM_LIMITED)
        try:
            ticket = queue.join()
        except QueueFull:
            raise ApiError(503, ErrorCode.QUEUE_FULL) from None
        logger.info("chat queue=%d", len(queue))
        # Trả vé cả ở tác vụ nền: client ngắt trước khi stream bắt đầu thì finally của chat_stream không chạy
        return StreamingResponse(
            with_pings(chat_stream(body, ticket)),
            media_type="text/event-stream",
            headers=SSE_HEADERS,
            background=BackgroundTask(queue.leave, ticket),
        )

    return app


def create_app_from_env() -> FastAPI:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    settings = get_settings()
    # Laptop mở ra Internet qua ngrok: thiếu khóa thì không khởi động
    require(settings.key, "CHATBOT_KEY")
    return create_app(settings)
