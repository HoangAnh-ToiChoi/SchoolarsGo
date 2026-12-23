"""Mốc hạn nào không dành cho sinh viên Việt Nam."""

import re

PEOPLE = r"(?:ứng viên|công dân|người|sinh viên|nhóm)(?: có)?(?: quốc tịch| hộ chiếu| bằng cử nhân)?"
GROUP = r"(?:EU|EEA|EFTA|Switzerland|Thụy Sĩ|Europeans?|châu Âu)"
EUROPEANS = re.compile(
    rf"(?:(?:for|cho|dành cho) )?(?:{PEOPLE} )?{GROUP}(?:(?: ?/ ?|, | and | or | và | hoặc ){GROUP})*"
    r"(?: applicants| citizens| nationals| students)?",
    re.IGNORECASE,
)


# Cùng luật cho câu SQL lọc theo khoảng hạn nộp (retrieval/sql_queries.py)
EUROPEANS_SQL = f"^(?:{EUROPEANS.pattern})$"


def only_europeans(applies_to: str) -> bool:
    """ "European applicants", "EU/EEA/Switzerland". "Non-EU" và "đợt có học bổng EU" thì không phải."""
    return bool(EUROPEANS.fullmatch(applies_to.strip()))
