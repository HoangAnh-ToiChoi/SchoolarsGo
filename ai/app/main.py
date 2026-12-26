import logging
import re
import time
import uuid
from collections.abc import Awaitable, Callable

from fastapi import Depends, FastAPI, Request, Response

from app.auth import require_key
from app.config import Settings, load_settings
from app.errors import ApiError, register_errors
from app.limits import BodyLimitMiddleware, ensure_item_count
from app.rankers import build_ranker
from app.schemas import HealthResponse, RankRequest, RankResponse, SimilarRequest, SimilarResponse

logger = logging.getLogger("scholarsgo.ai")

MAX_REQUEST_ID_CHARS = 64
REQUEST_ID_UNSAFE = re.compile(r"[^A-Za-z0-9._-]")


def clean_request_id(raw: str) -> str:
    # Header do client gửi: chỉ giữ ký tự an toàn để không chèn dòng giả vào log
    cleaned = REQUEST_ID_UNSAFE.sub("", raw)[:MAX_REQUEST_ID_CHARS]
    return cleaned or uuid.uuid4().hex


async def log_request(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000
    request_id = clean_request_id(request.headers.get("x-request-id", ""))
    # Chỉ ghi siêu dữ liệu: nội dung hồ sơ không bao giờ vào log
    logger.info(
        "%s %s %s %.0fms request_id=%s",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
        request_id,
    )
    return response


def create_app(settings: Settings) -> FastAPI:
    ranker = build_ranker(settings.rank_model)
    guard = Depends(require_key(settings.rank_key))

    def ensure_ready() -> None:
        # Bên gọi thấy 5xx thì dùng cách dự phòng, giống khi dịch vụ tắt
        if not ranker.ready:
            raise ApiError(503, "MODEL_NOT_READY", "Model xếp hạng chưa sẵn sàng")

    app = FastAPI(title="ScholarsGo AI", version="1", docs_url=None, redoc_url=None, openapi_url=None)
    register_errors(app)
    # Middleware thêm sau bọc ngoài: log_request ghi được cả response 413 của body_limit
    app.add_middleware(BodyLimitMiddleware, max_bytes=settings.max_body_bytes)
    app.middleware("http")(log_request)

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(ok=True, model=ranker.name, ready=ranker.ready)

    @app.post("/v1/rank", response_model=RankResponse, response_model_exclude_none=True, dependencies=[guard])
    def rank(body: RankRequest) -> RankResponse:
        ensure_item_count(len(body.items))
        ensure_ready()
        logger.info("rank items=%d model=%s", len(body.items), ranker.name)
        return ranker.rank(body)

    @app.post("/v1/similar", response_model=SimilarResponse, dependencies=[guard])
    def similar(body: SimilarRequest) -> SimilarResponse:
        ensure_item_count(len(body.candidates))
        ensure_ready()
        logger.info("similar candidates=%d model=%s", len(body.candidates), ranker.name)
        return ranker.similar(body)

    return app


def create_app_from_env() -> FastAPI:
    # Chạy thật (uvicorn --factory) mới bật log INFO; test giữ cấu hình logging của pytest
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    return create_app(load_settings())
