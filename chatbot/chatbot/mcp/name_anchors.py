"""Chữ nào trong tiêu đề là tên riêng của học bổng, chữ nào chỉ là ngành hay mô tả.

Không dò theo danh sách ngành vì không bao giờ đủ. Tiêu đề tự cho biết: tên riêng viết hoa và đứng ở chỗ của
tên ("Sakata", "Hiệp định", "GKS"), còn ngành đứng sau ("... cho du học sinh ngành nông nghiệp").
"""

import re
from functools import lru_cache
from typing import NamedTuple

from chatbot.mcp.places import places_in
from chatbot.retrieval.name_match import MIN_ACRONYM, MIN_PREFIX, YEAR, abbreviates, phrase, read_title
from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.name_words import COMMON, GENERIC
from chatbot.retrieval.regions import ELSEWHERE, PEOPLE_OF, PLACE_NAMES

# "hoc bong Chevening" gõ không dấu
NOUN = frozenset(("hoc", "bong"))
# Chữ chỉ loại, tiêu đề có hay không cũng vẫn là học bổng đó
KIND = NOUN | frozenset(
    "award awards fellowship fellowships grant grants program programme programmes programs scholarship "
    "scholarships".split()
)
# Chữ mở đầu hay gặp trong tiêu đề tiếng Việt: bậc học, đối tượng, loại trường, mức hỗ trợ
VIETNAMESE_COMMON = frozenset(
    "bac ban cap cuu dai dien doi du gia hoc ho khoa ky mien moi mot nam nganh nghien ngoai nguoi nhan nuoc "
    "phan phi quoc sau si sinh tap te thac thuat tien tieng toan tot tro truong tu va vien viet".split()
)
# Tên nước đi kèm ("Chevening UK") không phải là phần của tên học bổng
PLACES = frozenset(word for name in (*PLACE_NAMES, *ELSEWHERE) for word in words(plain(name)))
# Tên bằng viết tắt, ngoài các bằng đã có trong GENERIC
DEGREES = frozenset("dba dphil llb ma meng mpa mph mphil mpp mres".split())
DULL = GENERIC | COMMON | NOUN | VIETNAMESE_COMMON | DEGREES
# Mảnh ngắn hơn thế này mà không phải tên riêng thì quá yếu để đoán: "y" trong "y khoa"
MIN_EVIDENCE = 4
SEGMENTS = re.compile(r"[()–|,“”\"]| - ")
LEADING = re.compile(r"^(học bổng|the) ", re.IGNORECASE)


class Anchors(NamedTuple):
    # Đã bỏ dấu
    names: frozenset[str]
    # Chữ không dấu có viết hoa: tên riêng hoặc ngành viết bằng tiếng Anh, chưa đủ để chắc
    capital: frozenset[str]


def _is_acronym(word: str) -> bool:
    return sum(char.isupper() for char in word) > 1


def _first_name(tokens: list[str]) -> set[str]:
    """Chữ đầu tiên không phải chữ chung: "The University of Gothenburg ..." là "gothenburg"."""
    first = next((word for word in tokens if plain(word) not in DULL), "")
    return {plain(first)} if first[:1].isupper() else set()


@lru_cache(maxsize=4096)
def read_anchors(title: str) -> Anchors:
    head, *_ = title.split(":")
    names = _first_name(words(SEGMENTS.split(head)[0]))
    for segment in SEGMENTS.split(LEADING.sub("", title)):
        # "(Chính phủ Anh)", "– Đề án 89": cụm tiếng Việt viết hoa ở đầu một phần
        first = next(iter(words(segment)), "")
        if first[:1].isupper() and not first.isascii():
            names.add(plain(first))
    for segment in SEGMENTS.split(head):
        tokens = words(segment)
        # Sau chữ thường thì đó là vật được nhắc tới: "theo điểm JLPT", "Women in STEM"
        names |= {
            plain(word)
            for before, word in zip(["", *tokens], tokens, strict=False)
            if _is_acronym(word) and not before[:1].islower()
        }
    capital = {word.lower() for word in words(title) if word.isascii() and not word.islower()}
    return Anchors(frozenset(names - DULL - PLACES - PEOPLE_OF), frozenset(capital - DULL))


def _same(asked: str, name: str) -> bool:
    """Gõ tắt phần đầu của tên cũng được, như cách so của chatbot."""
    return asked == name or (len(asked) >= MIN_PREFIX and name.startswith(asked))


def _starts(asked: str, title: str) -> bool:
    """Trùng phần đầu tiêu đề từ hai chữ ("Danish Government"), hoặc cả tiêu đề bỏ phần trong ngoặc."""
    core, whole = read_title(title).core, phrase(YEAR.sub(" ", asked))
    if whole == core:
        return True
    start = words(LEADING.sub("", YEAR.sub(" ", asked).strip()))
    while start and plain(start[-1]) in KIND:
        start.pop()
    begins = LEADING.sub("", YEAR.sub(" ", title).strip())
    if len(start) < 2 or not begins[:1].isupper() or not all(word.isascii() for word in start):
        return False
    return phrase(begins).startswith(phrase(" ".join(start))) or core.startswith(phrase(" ".join(start)))


def is_named(asked: str, title: str) -> bool:
    """Trong chữ được hỏi có tên riêng của học bổng này."""
    in_places = {word for group in places_in(words(asked)) for word in group}
    tokens = [word for word in words(asked) if word not in in_places]
    names = read_anchors(title).names
    if any(_same(plain(word), name) for word in tokens if plain(word) not in DULL for name in names):
        return True
    short = (word.lower() for word in tokens if word.isupper() and len(word) >= MIN_ACRONYM)
    return any(abbreviates(word, title) for word in short) or _starts(asked, title)


def may_be_named(asked: str, title: str) -> bool:
    """Trùng một chữ tiếng Anh viết hoa trong tiêu đề: có thể là tên, có thể là ngành."""
    capital = read_anchors(title).capital
    tokens = {word.lower() for word in words(asked) if len(word) >= MIN_EVIDENCE}
    return any(_same(word, name) for word in tokens for name in capital)
