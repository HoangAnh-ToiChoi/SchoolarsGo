"""Tên nước người dùng gửi vào công cụ, kể cả tên tiếng Việt ("Anh"), so với cột nước của học bổng.

Bảng tên nằm ở retrieval/regions.py. Phần đọc tên tiếng Việt để ở đây vì chatbot tìm tên nước ngay trong câu
hỏi: thêm "Anh", "Ý", "Áo" vào bảng chung thì nó bắt nhầm cả chữ thường.
"""

import re
from typing import Literal, NamedTuple

from chatbot.retrieval.name_text import plain
from chatbot.retrieval.regions import (
    ASIA,
    ELSEWHERE,
    EUROPE,
    REGION_NAMES,
    VIETNAMESE_NAMES,
    countries_of,
    nearby,
)

CountryMatch = Literal["exact", "region"]
SEPARATORS = re.compile(r"[,;/]")
# Cách gọi khác, đã bỏ dấu và chữ "nước" đứng đầu
OTHER_NAMES = {
    "vuong quoc anh": "United Kingdom",
    "hoa ky": "United States",
    "nhat": "Japan",
    "han": "South Korea",
    "tan tay lan": "New Zealand",
    "cong hoa sec": "Czech Republic",
    "czechia": "Czech Republic",
}
# Tên không dấu, chữ thường → tên mà regions.py hiểu
ENGLISH_NAMES = {
    **{plain(name): name for name in (*EUROPE, *ASIA, *ELSEWHERE)},
    **{plain(vietnamese): name for name, vietnamese in VIETNAMESE_NAMES.items()},
    **{plain(vietnamese): region for region, vietnamese in REGION_NAMES.items()},
    **OTHER_NAMES,
}


class Place(NamedTuple):
    """`names`: các nước được hỏi. `regions`: chỗ chỉ ghi khu vực mà có thể gồm nước đó. Đều đã bỏ dấu."""

    names: frozenset[str]
    regions: frozenset[str]

    def match(self, country: str | None) -> CountryMatch | None:
        listed = {plain(part.strip()) for part in SEPARATORS.split(country or "")}
        if listed & self.names:
            return "exact"
        return "region" if listed & self.regions else None


def read_place(asked: str) -> Place:
    key = plain(" ".join(asked.replace(".", "").split())).removeprefix("nuoc ")
    name = ENGLISH_NAMES.get(key, key)
    return Place(
        names=frozenset(plain(country) for country in countries_of(name)),
        regions=frozenset(plain(region) for region in nearby(name)),
    )
