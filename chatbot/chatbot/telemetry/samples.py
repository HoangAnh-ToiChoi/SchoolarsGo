"""Câu hỏi mẫu (đã che thông tin cá nhân) chỉ giữ 90 ngày.

Xóa lúc chatbot khởi động và mỗi lần ghi mẫu mới, không chờ `refresh`: lệnh đó không chạy với bản dữ liệu v2.
"""

import asyncio
import logging
from collections.abc import Awaitable, Callable

import psycopg

logger = logging.getLogger("scholarsgo.chatbot")

# Đủ để soạn thêm bộ câu đo, rồi xóa. Đổi số này thì sửa cả lời đồng ý ở trang chat
SAMPLE_RETENTION_DAYS = 90
PURGE_SQL = "DELETE FROM question_samples WHERE created_at < now() - make_interval(days => %s)"


def purge_samples(connection: psycopg.Connection, days: int = SAMPLE_RETENTION_DAYS) -> int:
    return connection.execute(PURGE_SQL, (days,)).rowcount


def make_purge(connect: Callable[[], psycopg.Connection]) -> Callable[[], Awaitable[None]]:
    def purge() -> int:
        with connect() as connection:
            return purge_samples(connection)

    async def purge_on_start() -> None:
        try:
            logger.info("đã xóa %d câu hỏi mẫu quá hạn lưu", await asyncio.to_thread(purge))
        except Exception as exc:
            # Postgres chưa bật: chatbot vẫn phải lên được, /health báo chưa sẵn sàng
            logger.warning("chưa xóa được câu hỏi mẫu quá hạn: %s", type(exc).__name__)

    return purge_on_start
