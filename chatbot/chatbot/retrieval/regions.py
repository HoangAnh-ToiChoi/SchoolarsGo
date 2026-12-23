"""Tên nước trong câu hỏi và tên nước trong dữ liệu: hỏi theo vùng ("châu Âu"), cách gọi khác ("UK")."""

EUROPE = (
    "Austria", "Belgium", "Bulgaria", "Croatia", "Czech Republic", "Denmark", "Estonia", "Finland", "France",
    "Germany", "Greece", "Hungary", "Iceland", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg",
    "Malta", "Netherlands", "Norway", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain",
    "Sweden", "Switzerland", "Turkey", "United Kingdom",
)  # fmt: skip
OUTSIDE_EU = frozenset(("Iceland", "Norway", "Switzerland", "Turkey", "United Kingdom"))
HONG_KONG = ("Hong Kong", "Hồng Kông")
# Không có Việt Nam: người hỏi học bổng "ở châu Á" muốn đi nước khác
ASIA = (
    "Brunei", "China", *HONG_KONG, "India", "Indonesia", "Japan", "Malaysia", "Philippines", "Singapore",
    "South Korea", "Taiwan", "Thailand",
)  # fmt: skip
NAMES = {
    # Erasmus Mundus học ở nhiều nước châu Âu nên cột nước ghi thẳng "Europe"
    "europe": ("Europe", *EUROPE),
    **dict.fromkeys(("eu", "european union"), ("Europe", *(c for c in EUROPE if c not in OUTSIDE_EU))),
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

# Tên nước trong câu trả lời do code viết
VIETNAMESE_NAMES = {
    "Europe": "châu Âu", "International": "nhiều nước", "Australia": "Úc", "Austria": "Áo", "Belgium": "Bỉ",
    "China": "Trung Quốc", "Czech Republic": "Séc", "Denmark": "Đan Mạch", "Finland": "Phần Lan",
    "France": "Pháp", "Germany": "Đức", "Greece": "Hy Lạp", "Hong Kong": "Hồng Kông", "India": "Ấn Độ",
    "Italy": "Ý", "Japan": "Nhật Bản", "Netherlands": "Hà Lan", "Norway": "Na Uy", "Poland": "Ba Lan",
    "Portugal": "Bồ Đào Nha", "South Korea": "Hàn Quốc", "Spain": "Tây Ban Nha", "Sweden": "Thụy Điển",
    "Switzerland": "Thụy Sĩ", "Taiwan": "Đài Loan", "Thailand": "Thái Lan", "Turkey": "Thổ Nhĩ Kỳ",
    "United Kingdom": "Anh", "United States": "Mỹ", "Vietnam": "Việt Nam",
}  # fmt: skip

# Cách gọi nước viết liền một chữ: "học bổng UK" là hỏi theo nước, không phải tên học bổng
SHORT_NAMES = frozenset(name for name in NAMES if " " not in name)
PLACE_NAMES = SHORT_NAMES | frozenset((*EUROPE, *ASIA))
# Tính từ chỉ nước trong bản tiếng Anh của câu hỏi: "Japanese scholarships"
PEOPLE_OF = frozenset(
    "african american asian australian austrian belgian british canadian chinese czech danish dutch english "
    "european finnish french german greek hungarian indian indonesian irish italian japanese korean "
    "malaysian norwegian overseas polish portuguese romanian russian scandinavian scottish singaporean "
    "spanish swedish swiss taiwanese thai turkish".split()
)


def countries_of(asked: str) -> list[str]:
    return list(NAMES.get(asked.strip().lower(), (asked.strip(),)))


def nearby(asked: str) -> list[str]:
    """Nơi gợi ý khi không có học bổng nào ghi đúng nước được hỏi."""
    in_europe = any(country in EUROPE for country in countries_of(asked))
    return ["Europe", "International"] if in_europe else ["International"]
