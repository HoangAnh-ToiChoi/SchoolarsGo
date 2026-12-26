"""Tên nước người dùng gửi vào công cụ, kể cả tên tiếng Việt ("Anh"), so với cột nước của học bổng.

Bảng tên nằm ở retrieval/regions.py. Phần đọc tên tiếng Việt để ở đây vì chatbot tìm tên nước ngay trong câu
hỏi: thêm "Anh", "Ý", "Áo" vào bảng chung thì nó bắt nhầm cả chữ thường.
"""

import re
from collections.abc import Iterable
from typing import Literal, NamedTuple

from chatbot.mcp.country_names import OTHER_COUNTRIES, OTHER_NAMES
from chatbot.retrieval.name_text import plain
from chatbot.retrieval.regions import (
    ASIA,
    ELSEWHERE,
    EUROPE,
    NAMES,
    REGION_NAMES,
    VAGUE_PLACES,
    VIETNAMESE_NAMES,
    countries_of,
    nearby,
)

CountryMatch = Literal["exact", "region"]
UNKNOWN_PLACE = (
    "Không nhận ra tên nước này nên chưa tìm gì cả; đừng nói là không có học bổng. Gọi lại với MỘT tên nước "
    'bằng tiếng Anh, ví dụ "United Kingdom", hoặc một khu vực như "Europe". Hỏi nhiều nước thì gọi từng nước.'
)
SEPARATORS = re.compile(r"[,;/]")
# Đứng trước tên nước mà không phải là phần của tên: "nước Đức", "CHLB Đức", "Kingdom of Norway"
TITLES = re.compile(
    r"^(nuoc|dat nuoc|vuong quoc|cong hoa|chlb|ch|lien bang|the|kingdom of|republic of|federal republic of) "
)


def _key(name: str) -> str:
    """Bỏ dấu, khoảng trắng và gạch nối: "Hung-ga-ri", "hungari" là một."""
    return "".join(char for char in plain(name) if char.isalnum())


# Tên viết liền không dấu → tên mà regions.py hiểu
KNOWN_NAMES = {
    **{_key(name): name for name in (*OTHER_COUNTRIES, *EUROPE, *ASIA, *ELSEWHERE, *VAGUE_PLACES, *NAMES)},
    **{_key(vietnamese): name for name, vietnamese in VIETNAMESE_NAMES.items()},
    **{_key(vietnamese): region for region, vietnamese in REGION_NAMES.items()},
    **{_key(other): name for name, others in OTHER_NAMES.items() for other in others.split(",")},
}


def known_name(asked: str) -> str | None:
    """Tên chuẩn của nước hoặc khu vực, None khi không nhận ra."""
    rest = " ".join(re.sub(r"[.-]", " ", plain(asked)).split())
    while True:
        if name := KNOWN_NAMES.get(_key(rest)):
            return name
        shorter = TITLES.sub("", rest)
        if shorter == rest:
            return None
        rest = shorter


# Tên nước ngắn viết có dấu: "án" không phải là "Ấn", "mỳ" không phải là "Mỹ"
ACCENTED_NAMES = frozenset(
    name.strip().lower()
    for names in (*VIETNAMESE_NAMES.values(), *REGION_NAMES.values(), *OTHER_NAMES.values())
    for name in names.split(",")
)
MAX_NAME_WORDS = 6


def places_in(tokens: list[str]) -> list[list[str]]:
    """Các cụm là tên nước trong một chuỗi chữ, cụm dài trước: "Bắc Ireland" không bị đọc thành "Ireland"."""
    found, start = [], 0
    while start < len(tokens):
        for size in range(min(MAX_NAME_WORDS, len(tokens) - start), 0, -1):
            group = tokens[start : start + size]
            short = size == 1 and not group[0].isascii() and group[0].lower() not in ACCENTED_NAMES
            if not short and known_name(" ".join(group)):
                found.append(group)
                start += size - 1
                break
        start += 1
    return found


class UnknownPlace(Exception):
    """Người gọi trả UNKNOWN_PLACE thay cho danh sách."""


class Place(NamedTuple):
    """`names`: các nước được hỏi. `regions`: chỗ chỉ ghi khu vực mà có thể gồm nước đó. Đều đã bỏ dấu."""

    names: frozenset[str]
    regions: frozenset[str]
    # False: tên không có trong bảng, còn phải xem cột nước của dữ liệu có tên đó không
    known: bool = True

    def match(self, country: str | None) -> CountryMatch | None:
        listed = {plain(part.strip()) for part in SEPARATORS.split(country or "")}
        if listed & self.names:
            return "exact"
        return "region" if listed & self.regions else None


def read_place(asked: str) -> Place:
    known = known_name(asked)
    name = known or asked.strip()
    return Place(
        names=frozenset(plain(country) for country in countries_of(name)),
        regions=frozenset(plain(region) for region in nearby(name)),
        known=known is not None,
    )


def check_place(place: Place | None, countries: Iterable[str | None]) -> None:
    """Tên lạ mà vẫn lọc thì người hỏi nhận "0 học bổng ở nước này", trong khi có thể có rất nhiều."""
    if place and not place.known and not any(place.match(country) == "exact" for country in countries):
        raise UnknownPlace
