"""Hỏi theo vùng: học bổng ghi từng nước, còn người dùng hỏi "châu Âu"."""

EUROPE = (
    "Austria", "Belgium", "Bulgaria", "Croatia", "Czech Republic", "Denmark", "Estonia", "Finland", "France",
    "Germany", "Greece", "Hungary", "Iceland", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg",
    "Malta", "Netherlands", "Norway", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain",
    "Sweden", "Switzerland", "Turkey", "United Kingdom",
)  # fmt: skip
# Erasmus Mundus học ở nhiều nước châu Âu nên cột nước ghi thẳng "Europe"
REGIONS = {"europe": ("Europe", *EUROPE)}


def countries_of(asked: str) -> list[str]:
    return list(REGIONS.get(asked.strip().lower(), (asked,)))
