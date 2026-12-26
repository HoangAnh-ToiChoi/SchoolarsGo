"""Số kiểu JavaScript: luật xét điều kiện chép từ backend phải ra đúng từng chữ như bản Node.

format() và round() của Python làm tròn 3.125 thành 3.12, còn toFixed(2) của JavaScript thành 3.13.
"""

import math
import re
from decimal import ROUND_HALF_UP, Decimal

DECIMAL_TEXT = re.compile(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")


def js_number(value) -> float:
    """Number(value): rỗng thành 0, chữ không phải số thành NaN. Nhận cả Decimal của psycopg."""
    if value is None:
        return 0.0
    if isinstance(value, int | float | Decimal):
        return float(value)
    text = value.strip() if isinstance(value, str) else "?"
    if not text:
        return 0.0
    # float() của Python nhận cả "1_000" và "nan", JavaScript thì không
    return float(text) if DECIMAL_TEXT.fullmatch(text) else math.nan


def to_fixed(value: float, digits: int) -> str:
    """value.toFixed(digits) với số không âm: làm tròn nửa lên trên đúng giá trị nhị phân đang lưu."""
    # Cộng 0.0 để -0.0 thành 0.0: JavaScript in "0.00", Decimal in "-0.00"
    return str(Decimal(value + 0.0).quantize(Decimal(1).scaleb(-digits), ROUND_HALF_UP))


def js_text(value) -> str:
    """`${value}`: 100.0 hiện là "100"."""
    return str(int(value)) if isinstance(value, float) and value.is_integer() else str(value)
