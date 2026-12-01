import hmac
from collections.abc import Callable

from fastapi import Header

from app.errors import ApiError


def require_key(expected: str) -> Callable[[str | None], None]:
    expected_bytes = expected.encode()

    def guard(x_internal_key: str | None = Header(default=None)) -> None:
        # So bằng bytes: compare_digest trên str có ký tự ngoài ASCII sẽ ném TypeError (thành 500)
        given = (x_internal_key or "").encode()
        if not given or not hmac.compare_digest(given, expected_bytes):
            raise ApiError(401, "UNAUTHORIZED", "Thiếu hoặc sai x-internal-key")

    return guard
