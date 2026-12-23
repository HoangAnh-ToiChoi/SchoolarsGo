"""Chỗ của một cái tên trong câu hỏi: ngay cạnh chữ "học bổng".

"Có những học bổng MEXT nào?" hỏi về một cái tên, còn "mình học ở FPT, có học bổng nào ở Nhật?" thì không, dù
cả hai đều có một chữ viết hoa không nằm trong dữ liệu.
"""

import re
from collections.abc import Iterable, Sequence
from itertools import dropwhile, takewhile

from chatbot.retrieval.name_text import plain, words

NOUN = ["hoc", "bong"]
# Tên và chữ "học bổng" phải ở cùng một vế: "mình học FPT, có học bổng nào..."
CLAUSE = re.compile(r"[,;:?!()\n]|\.(?!\d)")
# Chữ được phép đứng giữa "học bổng" và tên: "học bổng nào của Quỹ X", "học bổng toàn phần X"
AFTER = frozenset(
    "nao gi cua tu do tai thuoc nam toan phan chinh phu quy truong dai hoc tap doan cong ty to chuc vien "
    "chuong trinh mang ten".split()
)
# "X hiện có những loại học bổng nào": giữa tên và "học bổng" phải có chữ "có"
BEFORE = frozenset("hien dang van con co nhung cac may nhieu bao loai suat goi chuong trinh".split())
# "Sinh viên FPT có những học bổng nào" hỏi cho người học trường đó
PEOPLE = {("vien", "sinh"), ("sinh", "hoc"), ("vien", "hoc")}
EN_NOUNS = frozenset(
    "scholarship scholarships award awards fellowship fellowships grant grants scholars programme programmes "
    "program programs".split()
)
EN_AFTER = frozenset("offered funded provided given from by of at the".split())


def _run(tokens: Iterable[str], skipped: frozenset[str], shared: set[str]) -> list[str]:
    return list(takewhile(shared.__contains__, dropwhile(skipped.__contains__, tokens)))


def _vietnamese(tokens: list[str], shared: set[str]) -> set[str]:
    found = set()
    for start in (i for i in range(len(tokens)) if tokens[i : i + 2] == NOUN):
        found.update(_run(tokens[start + 2 :], AFTER, shared))
        left = tokens[:start][::-1]
        link = list(takewhile(BEFORE.__contains__, left))
        subject = _run(left, BEFORE, shared)
        if "co" in link and tuple(left[len(link) + len(subject) :][:2]) not in PEOPLE:
            found.update(subject)
    return found


def _english(tokens: list[str], shared: set[str]) -> set[str]:
    found = set()
    for place in (i for i, token in enumerate(tokens) if token in EN_NOUNS):
        found.update(takewhile(shared.__contains__, reversed(tokens[:place])))
        if tokens[place + 1 : place + 2] and tokens[place + 1] in EN_AFTER:
            found.update(_run(tokens[place + 1 :], EN_AFTER, shared))
    return found


def name_spots(texts: Sequence[str], shared: set[str]) -> set[str]:
    """`shared`: chữ không dấu có ở mọi bản viết của câu hỏi, vì tên riêng giữ nguyên khi dịch."""
    clauses = [clause for text in texts for clause in CLAUSE.split(plain(text))]
    # Năm đứng xen giữa: "học bổng 2027 của X"
    tokens = [[word for word in words(clause) if not word.isdigit()] for clause in clauses]
    return set().union(*(_vietnamese(part, shared) | _english(part, shared) for part in tokens))
