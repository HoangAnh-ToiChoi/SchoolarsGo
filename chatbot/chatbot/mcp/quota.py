"""Trần số lượt gọi công cụ mỗi phút khi mở ra Internet (spec 4.5). Không ghi IP vào log hay ổ đĩa."""

import time
from collections import deque
from collections.abc import Callable
from ipaddress import IPv6Address, ip_address, ip_network

WINDOW_SECONDS = 60
MAX_CALLS = 120
MAX_CALLS_PER_IP = 30
# Cloudflare gắn IP người gọi vào đây; IP của kết nối luôn là cloudflared trên máy này
IP_HEADER = "cf-connecting-ip"
# https://platform.claude.com/docs/en/api/ip-addresses, mục Outbound, đọc 2026-12-25. Nhiều người dùng Claude
# đi chung các dải này nên không tính theo IP, chỉ tính vào trần chung
ANTHROPIC = (ip_network("160.79.104.0/21"), ip_network("153.61.208.0/20"))
SHARED, UNKNOWN = "anthropic", "unknown"


class TooMany(Exception):
    """`seconds`: còn bao lâu thì gọi lại được."""

    def __init__(self, seconds: float) -> None:
        super().__init__()
        self.seconds = max(1, round(seconds))


def caller_of(values: list[str]) -> str:
    """Khóa để đếm. Header thiếu, lặp hay sai dạng thì dồn chung một nhóm, để bỏ header không né được trần."""
    try:
        (value,) = values
        address = ip_address(value.strip())
    except ValueError:
        return UNKNOWN
    if isinstance(address, IPv6Address):
        if not address.ipv4_mapped:
            # Một người thường có cả dải /64, đổi địa chỉ trong dải không được tính là người khác
            return str(ip_network((int(address), 64), strict=False))
        address = address.ipv4_mapped
    return SHARED if any(address in network for network in ANTHROPIC) else str(address)


class Quota:
    """Đếm trong 60 giây gần nhất. Chỉ nhớ các lượt đã nhận: tối đa `calls` mục, dù bao nhiêu IP gọi tới."""

    def __init__(
        self,
        calls: int = MAX_CALLS,
        per_ip: int = MAX_CALLS_PER_IP,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._calls, self._per_ip, self._clock = calls, per_ip, clock
        self._accepted: deque[tuple[float, str]] = deque()

    def admit(self, ip_values: list[str]) -> None:
        now, caller = self._clock(), caller_of(ip_values)
        while self._accepted and self._accepted[0][0] <= now - WINDOW_SECONDS:
            self._accepted.popleft()

        # Lượt bị từ chối không được ghi: một IP gọi dồn dập không ăn hết phần chung của người khác
        own = [at for at, each in self._accepted if each == caller]
        if caller != SHARED and len(own) >= self._per_ip:
            raise TooMany(own[0] + WINDOW_SECONDS - now)
        if len(self._accepted) >= self._calls:
            raise TooMany(self._accepted[0][0] + WINDOW_SECONDS - now)
        self._accepted.append((now, caller))
