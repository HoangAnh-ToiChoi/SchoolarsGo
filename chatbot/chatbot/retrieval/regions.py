"""Tên nước trong câu hỏi và tên nước trong dữ liệu: hỏi theo vùng ("châu Âu"), cách gọi khác ("UK")."""

EUROPE = (
    "Austria", "Belgium", "Bulgaria", "Croatia", "Czech Republic", "Denmark", "Estonia", "Finland", "France",
    "Germany", "Greece", "Hungary", "Iceland", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg",
    "Malta", "Netherlands", "Norway", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain",
    "Sweden", "Switzerland", "Turkey", "United Kingdom",
)  # fmt: skip
HONG_KONG = ("Hong Kong", "Hồng Kông")
# Không có Việt Nam: người hỏi học bổng "ở châu Á" muốn đi nước khác
ASIA = (
    "Brunei", "China", *HONG_KONG, "India", "Indonesia", "Japan", "Malaysia", "Philippines", "Singapore",
    "South Korea", "Taiwan", "Thailand",
)  # fmt: skip
NAMES = {
    # Erasmus Mundus học ở nhiều nước châu Âu nên cột nước ghi thẳng "Europe"
    "europe": ("Europe", *EUROPE),
    "asia": ASIA,
    "southeast asia": ("Brunei", "Indonesia", "Malaysia", "Philippines", "Singapore", "Thailand"),
    "nordic": ("Denmark", "Finland", "Iceland", "Norway", "Sweden"),
    "scandinavia": ("Denmark", "Norway", "Sweden"),
    "north america": ("Canada", "United States"),
    "hong kong": HONG_KONG,
    **dict.fromkeys(("uk", "england", "scotland", "wales", "great britain"), ("United Kingdom",)),
    **dict.fromkeys(("us", "usa", "america", "united states of america"), ("United States",)),
    **dict.fromkeys(("korea", "republic of korea"), ("South Korea",)),
    **dict.fromkeys(("holland", "the netherlands"), ("Netherlands",)),
}
# Cột nước ghi thế này thì chưa biết học ở nước nào
VAGUE_PLACES = {
    "Europe": "Nước học: tài liệu chỉ ghi khu vực châu Âu, chưa ghi nước cụ thể",
    "International": "Nước học: tài liệu ghi là học bổng quốc tế, chưa ghi nước cụ thể",
}


def countries_of(asked: str) -> list[str]:
    return list(NAMES.get(asked.strip().lower(), (asked.strip(),)))


def nearby(asked: str) -> list[str]:
    """Nơi gợi ý khi không có học bổng nào ghi đúng nước được hỏi."""
    in_europe = any(country in EUROPE for country in countries_of(asked))
    return ["Europe", "International"] if in_europe else ["International"]
