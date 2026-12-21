from datetime import UTC, date, datetime

import pytest

from chatbot.data.open_filter import is_open, to_vn_date, vn_today
from chatbot.schemas.data import ScholarshipRow
from tests.conftest import TODAY


def row(**fields) -> ScholarshipRow:
    return ScholarshipRow(id="x", title="T", updated_at="2026-12-01", **fields)


@pytest.mark.parametrize(
    ("fields", "expected"),
    [
        ({"deadline": None}, True),  # chưa rõ hạn vẫn mở
        ({"deadline": "2026-12-21"}, True),  # hạn hôm nay: mở tới hết 23:59 giờ VN
        ({"deadline": "2026-12-20"}, False),
        ({"deadline": "2026-12-20 23:59:59"}, False),  # dòng cũ lưu 23:59:59 vẫn đọc theo ngày
        ({"deadline": "2026-12-20T17:00:00Z"}, True),  # có múi giờ: 0h ngày 21 giờ VN
        ({"deadline": "2027-01-01", "is_active": False}, False),
    ],
)
def test_matches_backend_only_open(fields, expected):
    assert is_open(row(**fields), TODAY) is expected


def test_vn_today_uses_vietnam_timezone():
    # 18:00 UTC ngày 20 = 01:00 ngày 21 giờ VN
    assert vn_today(datetime(2026, 12, 20, 18, 0, tzinfo=UTC)) == TODAY


def test_to_vn_date_accepts_offset():
    assert to_vn_date("2026-12-20T20:00:00-05:00") == date(2026, 12, 21)
