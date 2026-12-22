"""Cập nhật index định kỳ (`refresh`): kéo học bổng đổi, encode chunk đổi, dọn câu hỏi mẫu cũ, ghi nhật ký.

Chạy theo lịch (launchd, scripts/refreshIndex.plist) lúc ít người chat. Hai lớp tránh đụng phiên chat trên máy
8 GB: khóa file (không chạy chồng hai lượt) và hoãn encode khi vừa có người chat (bge-m3 thứ hai ~2,2 GB).
"""

import fcntl
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path

# Mỗi Chủ nhật kéo trọn để gỡ học bổng đã bị xóa hẳn ở Express (route chỉ báo thay đổi)
FULL_WEEKDAY = 6
# Thiết kế mục 6: câu hỏi mẫu đã che PII chỉ giữ đủ để soạn goldset, rồi xóa
SAMPLE_RETENTION_DAYS = 90
BUSY_MINUTES = 10

BUSY_SQL = "SELECT count(*) FROM turn_metrics WHERE created_at > now() - make_interval(mins => %s)"
PURGE_SQL = "DELETE FROM question_samples WHERE created_at < now() - make_interval(days => %s)"
RUN_SQL = (
    "INSERT INTO index_runs (started_at, full_pull, changed, removed, chunks, encoded, error_code) "
    "VALUES (%s, %s, %s, %s, %s, %s, %s)"
)


class RefreshLocked(Exception):
    pass


@dataclass
class RunSummary:
    started_at: datetime
    full_pull: bool
    changed: int = 0
    removed: int = 0
    chunks: int = 0
    encoded: int = 0
    error_code: str | None = None


def is_full_day(today: date, forced: bool = False) -> bool:
    return forced or today.weekday() == FULL_WEEKDAY


@contextmanager
def refresh_lock(path: Path):
    """Khóa không chờ: lượt trước chưa xong thì lượt này dừng ngay thay vì xếp hàng."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w") as handle:
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise RefreshLocked(f"Lượt refresh khác đang chạy (khóa {path})") from error
        try:
            yield
        finally:
            fcntl.flock(handle, fcntl.LOCK_UN)


def chat_is_busy(connection, minutes: int = BUSY_MINUTES) -> bool:
    return connection.execute(BUSY_SQL, (minutes,)).fetchone()[0] > 0


def purge_samples(connection, days: int = SAMPLE_RETENTION_DAYS) -> int:
    return connection.execute(PURGE_SQL, (days,)).rowcount


def record_run(connection, summary: RunSummary) -> None:
    connection.execute(
        RUN_SQL,
        (
            summary.started_at,
            summary.full_pull,
            summary.changed,
            summary.removed,
            summary.chunks,
            summary.encoded,
            summary.error_code,
        ),
    )
