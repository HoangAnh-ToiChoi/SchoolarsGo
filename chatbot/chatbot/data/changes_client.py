"""Gọi route nội bộ của Express `GET /api/internal/scholarships/changes` (thay cho đọc DB production).

Hợp đồng (ScholarGo-api/src/routes/internal.routes.js): header `x-internal-key`; query `since` (ISO có múi
giờ), `afterId` (uuid, chỉ đi kèm since), `limit` (1–1000); trả `{ success, data: { items, next } }`, `next` =
`{ since, afterId }` cho trang sau hoặc null khi hết. Item cùng định dạng một dòng JSONL của
exportScholarships.js, kể cả học bổng đã tắt (is_active false). Học bổng bị xóa hẳn thì route không báo.
"""

import json
import logging
import time
from collections.abc import Callable
from datetime import datetime
from typing import Annotated

import httpx
from pydantic import AfterValidator, BaseModel, Field, StringConstraints, ValidationError

from chatbot.data.open_filter import to_vn_date
from chatbot.schemas.data import ScholarshipRow

logger = logging.getLogger("scholarsgo.chatbot")

CHANGES_PATH = "/api/internal/scholarships/changes"
PAGE_LIMIT = 200
# Trang 200 học bổng ~ vài trăm KB: trần 8 MB (tính sau giải nén) chặn trả lời bất thường làm tràn RAM laptop
MAX_RESPONSE_BYTES = 8_000_000
ATTEMPTS = 3
MAX_RETRY_AFTER_SECONDS = 30.0
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}
UUID_PATTERN = r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"


class SyncError(Exception):
    """Lỗi làm dừng cả lượt đồng bộ: mốc giữ ở trang cuối đã xử lý xong."""


def _instant(value: str) -> str:
    if datetime.fromisoformat(value.replace("Z", "+00:00")).tzinfo is None:
        raise ValueError("thiếu múi giờ")
    return value


def _date(value: str) -> str:
    to_vn_date(value)
    return value


Uuid = Annotated[str, StringConstraints(pattern=UUID_PATTERN)]
Short = Annotated[str, StringConstraints(max_length=500)]
Long = Annotated[str, StringConstraints(max_length=50_000)]
Link = Annotated[str, StringConstraints(max_length=2048)]
Instant = Annotated[str, StringConstraints(max_length=40), AfterValidator(_instant)]
DateText = Annotated[str, StringConstraints(max_length=40), AfterValidator(_date)]
Score = Annotated[float, Field(ge=0, allow_inf_nan=False)]


class IncomingScholarship(ScholarshipRow):
    """Một item route trả về: cùng trường với ScholarshipRow, thêm giới hạn kiểu / độ dài (không tin mạng)."""

    id: Uuid
    slug: Short | None = None
    title: Annotated[str, StringConstraints(min_length=1, max_length=500)]
    provider: Short | None = None
    country: Short | None = None
    university: Short | None = None
    degree: Short | None = None
    field_of_study: Short | None = None
    currency: Annotated[str, StringConstraints(max_length=10)] | None = None
    coverage: Short | None = None
    intake: Short | None = None
    language: Short | None = None
    summary: Long | None = None
    eligibility: Long | None = None
    requirements: Long | None = None
    benefits: Long | None = None
    application_url: Link | None = None
    source_url: Link | None = None
    amount: Score | None = None
    min_gpa: Score | None = None
    min_ielts: Score | None = None
    deadline: DateText | None = None
    is_active: bool = True
    admin_locked_at: Instant | None = None
    updated_at: Instant


class NextCursor(BaseModel):
    since: Instant
    afterId: Uuid | None = None


class Page(BaseModel):
    items: list[IncomingScholarship]
    next: NextCursor | None
    skipped: int = 0


def check_base_url(url: str) -> str:
    """https bắt buộc trừ máy local; không nhận user:pass, query trong URL."""
    try:
        parsed = httpx.URL(url.strip())
    except httpx.InvalidURL as error:
        raise SyncError("EXPRESS_URL không hợp lệ") from error
    local = parsed.host in LOCAL_HOSTS
    if parsed.scheme != "https" and not (parsed.scheme == "http" and local):
        raise SyncError("EXPRESS_URL phải là https (http chỉ cho localhost)")
    if not parsed.host or parsed.userinfo or parsed.query:
        raise SyncError("EXPRESS_URL chỉ gồm gốc https://host[:cổng], không kèm tài khoản hay query")
    return str(parsed).rstrip("/")


def _error_detail(item: object, error: ValidationError) -> str:
    # Chỉ ghi vị trí + loại lỗi, không ghi giá trị nhận được
    fields = ", ".join(".".join(str(part) for part in e["loc"]) + f" ({e['type']})" for e in error.errors())
    item_id = item.get("id") if isinstance(item, dict) else None
    return f"id={item_id if isinstance(item_id, str) and len(item_id) <= 40 else '?'}: {fields}"


def parse_page(body: object) -> Page:
    data = body.get("data") if isinstance(body, dict) and body.get("success") is True else None
    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        raise SyncError("Trả lời không đúng hợp đồng { success, data: { items, next } }")
    try:
        next_cursor = None if data.get("next") is None else NextCursor.model_validate(data["next"])
    except ValidationError as error:
        raise SyncError("Trường next của trả lời không hợp lệ") from error
    items, skipped = [], 0
    for item in data["items"]:
        try:
            items.append(IncomingScholarship.model_validate(item))
        except ValidationError as error:
            skipped += 1
            logger.warning("Bỏ qua học bổng hỏng %s", _error_detail(item, error))
    return Page(items=items, next=next_cursor, skipped=skipped)


class ChangesClient:
    def __init__(
        self,
        base_url: str,
        internal_key: str,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
        limit: int = PAGE_LIMIT,
    ) -> None:
        if not internal_key:
            raise SyncError("Thiếu biến môi trường INTERNAL_KEY")
        self.limit = limit
        self.sleep = sleep
        # Không theo chuyển hướng: khóa nội bộ không bao giờ bị gửi sang host khác
        self.http = httpx.Client(
            base_url=check_base_url(base_url),
            headers={"x-internal-key": internal_key},
            timeout=httpx.Timeout(30.0, connect=10.0),
            follow_redirects=False,
            transport=transport,
        )

    def close(self) -> None:
        self.http.close()

    def fetch(self, cursor: NextCursor | None) -> Page:
        params: dict[str, str | int] = {"limit": self.limit}
        if cursor:
            params["since"] = cursor.since
            if cursor.afterId:
                params["afterId"] = cursor.afterId
        for attempt in range(1, ATTEMPTS + 1):
            try:
                status, body, retry_after = self._get(params)
            except httpx.TransportError as error:
                if attempt == ATTEMPTS:
                    raise SyncError(
                        f"Không gọi được Express sau {ATTEMPTS} lần: {type(error).__name__}"
                    ) from error
                self.sleep(float(attempt))
                continue
            if status == 200:
                return parse_page(body)
            if (status == 429 or status >= 500) and attempt < ATTEMPTS:
                self.sleep(min(retry_after or float(attempt), MAX_RETRY_AFTER_SECONDS))
                continue
            raise SyncError(_status_message(status, body))
        raise AssertionError("unreachable")

    def _get(self, params: dict) -> tuple[int, object, float | None]:
        with self.http.stream("GET", CHANGES_PATH, params=params) as response:
            if response.is_redirect:
                raise SyncError(
                    f"Express trả chuyển hướng {response.status_code}: không theo, kiểm tra EXPRESS_URL"
                )
            declared = response.headers.get("content-length")
            if declared and declared.isdigit() and int(declared) > MAX_RESPONSE_BYTES:
                raise SyncError("Trả lời quá lớn")
            raw = bytearray()
            for part in response.iter_bytes():
                raw.extend(part)
                if len(raw) > MAX_RESPONSE_BYTES:
                    raise SyncError("Trả lời quá lớn")
            try:
                body = json.loads(bytes(raw))
            except ValueError:
                body = None
            return response.status_code, body, _retry_after(response.headers.get("retry-after"))


def _retry_after(value: str | None) -> float | None:
    try:
        return max(0.0, float(value)) if value else None
    except ValueError:
        return None


def _status_message(status: int, body: object) -> str:
    if status == 401:
        return "Express từ chối khóa nội bộ (401): INTERNAL_KEY trong chatbot/.env phải khớp biến trên Render"
    message = body.get("message") if isinstance(body, dict) else None
    detail = f": {message[:200]}" if isinstance(message, str) else ""
    return f"Express trả lỗi {status}{detail}"
