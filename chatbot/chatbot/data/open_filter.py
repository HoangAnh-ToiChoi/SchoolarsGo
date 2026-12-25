"""Luật "học bổng còn mở" chép từ backend, phải giữ đúng như bản gốc.

Nguồn, trong ScholarGo-api/src/utils/: scholarship/scholarshipFilter.js `onlyOpen` (is_active = true VÀ hạn
còn mở) và deadline.js `openDeadlineFilter` / `toVnDate`: hạn là NGÀY lịch giờ VN, còn mở khi hạn NULL hoặc
ngày hạn >= hôm nay giờ VN ("hạn 10/12" nhận đơn tới hết 23:59 ngày 10/12). So ngày với ngày, không so thời
điểm. Backend đổi luật thì sửa file này và test_open_filter.py cùng lúc.
"""

import re
from datetime import date, datetime
from zoneinfo import ZoneInfo

from chatbot.schemas.data import ScholarshipRow

VN_TZ = ZoneInfo("Asia/Ho_Chi_Minh")
# Chuỗi có múi giờ: "…Z" hoặc "…+07:00" / "…-0500" ở cuối (giống HAS_TIMEZONE của deadline.js)
HAS_TIMEZONE = re.compile(r"(?:z|[+-]\d{2}:?\d{2})$", re.IGNORECASE)


def vn_today(now: datetime | None = None) -> date:
    return (now or datetime.now(VN_TZ)).astimezone(VN_TZ).date()


def to_vn_date(deadline: str) -> date:
    # Cột lưu ngày địa phương không múi giờ: lấy 10 ký tự đầu; có múi giờ thì đổi sang giờ VN trước
    if HAS_TIMEZONE.search(deadline):
        return datetime.fromisoformat(deadline.replace("Z", "+00:00")).astimezone(VN_TZ).date()
    return date.fromisoformat(deadline[:10])


def is_open(row: ScholarshipRow, today: date) -> bool:
    if not row.is_active:
        return False
    return row.deadline is None or to_vn_date(row.deadline) >= today


# Cùng luật is_open viết bằng SQL cho bảng scholarships local (cột deadline = ngày lịch VN lúc 00:00).
# Tham số duy nhất là vn_today(). Sửa luật thì sửa cả hai chỗ trong file này.
OPEN_SQL = "is_active AND (deadline IS NULL OR deadline::date >= %s)"
# Đã qua hạn (chắc chắn theo ngày). Khác "không mở": bản ghi bị tắt mà chưa tới hạn thì không rõ lý do
EXPIRED_SQL = "deadline::date < %s"
