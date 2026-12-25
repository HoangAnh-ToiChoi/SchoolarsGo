"""Log của MCP server: chỉ tên công cụ, mã kết quả, thời gian. Không bao giờ có điều người dùng nhập.

Thông báo lỗi của SDK, psycopg, pydantic hay chép lại giá trị đầu vào, nên với logger của người khác chỉ in
tên logger và loại lỗi, bỏ nội dung. Mọi dòng ra stderr: stdout chỉ dành cho thông điệp MCP.
"""

import logging
import sys
import traceback
from pathlib import Path

OWN_LOGGER = "chatbot.mcp"
logger = logging.getLogger(OWN_LOGGER)


class PrivateFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        message = record.getMessage() if record.name == OWN_LOGGER else f"[{record.name}] đã ẩn nội dung"
        kind = record.exc_info[0] if record.exc_info else None
        error = f" ({kind.__name__})" if kind else ""
        return f"{self.formatTime(record)} {record.levelname} {message}{error}"


def setup_logging() -> None:
    handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(PrivateFormatter())
    logging.basicConfig(level=logging.WARNING, handlers=[handler], force=True)
    logger.setLevel(logging.INFO)


def log_listening(url: str) -> None:
    logger.info("đang nghe %s", url)


def log_call(tool: str, code: str, seconds: float) -> None:
    logger.info("tool=%s code=%s ms=%d", tool, code, seconds * 1000)


def log_rank_failure(code: str) -> None:
    logger.warning("rank code=%s, xếp theo hạn nộp", code)


def log_bad_row(scholarship_id: str, error: BaseException) -> None:
    """Chỉ id và loại lỗi: lời của lỗi chép lại chữ cào từ web."""
    logger.warning("bỏ qua học bổng id=%s: mốc hạn hỏng, %s", scholarship_id, type(error).__name__)


def log_failure(tool: str, error: BaseException) -> None:
    """Loại lỗi và chỗ xảy ra, đủ để tìm trong code. Không in lời của lỗi."""
    frames = traceback.extract_tb(error.__traceback__)
    place = f"{Path(frames[-1].filename).name}:{frames[-1].lineno}" if frames else "?"
    logger.error("tool=%s lỗi %s ở %s", tool, type(error).__name__, place)
