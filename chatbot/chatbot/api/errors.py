from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

from chatbot.schemas.events import MESSAGES, ErrorCode


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str | None = None) -> None:
        self.status = status
        self.code = code
        self.message = message or MESSAGES[code]
        super().__init__(self.message)


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


async def _api_error(_: Request, exc: ApiError) -> JSONResponse:
    return error_response(exc.status, exc.code, exc.message)


async def _invalid_request(_: Request, __: ValidationError) -> JSONResponse:
    return error_response(400, ErrorCode.INVALID_REQUEST, MESSAGES[ErrorCode.INVALID_REQUEST])


async def _http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    return error_response(exc.status_code, f"HTTP_{exc.status_code}", str(exc.detail))


async def _unexpected(_: Request, __: Exception) -> JSONResponse:
    return error_response(500, ErrorCode.INTERNAL, MESSAGES[ErrorCode.INTERNAL])


def register_errors(app: FastAPI) -> None:
    app.add_exception_handler(ApiError, _api_error)
    app.add_exception_handler(ValidationError, _invalid_request)
    app.add_exception_handler(StarletteHTTPException, _http_error)
    app.add_exception_handler(Exception, _unexpected)
