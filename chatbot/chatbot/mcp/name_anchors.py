"""Chữ nào trong tiêu đề là tên riêng của học bổng, chữ nào chỉ là ngành hay mô tả.

Không dò theo danh sách ngành vì không bao giờ đủ. Tiêu đề tự cho biết: tên riêng viết hoa và đứng ở chỗ của
tên ("Sakata", "Hiệp định", "GKS"), còn ngành đứng sau ("... cho du học sinh ngành nông nghiệp").
"""

import re
from functools import lru_cache
from typing import NamedTuple

from chatbot.mcp.places import Place, places_in, read_place
from chatbot.retrieval.name_match import MIN_ACRONYM, MIN_PREFIX, YEAR, abbreviates, phrase, read_title
from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.name_words import COMMON, GENERIC
from chatbot.retrieval.regions import ELSEWHERE, PEOPLE_OF, PLACE_NAMES, VAGUE_PLACES

# "hoc bong Chevening" gõ không dấu
NOUN = frozenset(("hoc", "bong"))
# Chữ chỉ loại, tiêu đề có hay không cũng vẫn là học bổng đó
KIND = NOUN | frozenset(
    "award awards fellowship fellowships grant grants program programme programmes programs scholarship "
    "scholarships".split()
)
# Chữ mở đầu hay gặp trong tiêu đề tiếng Việt: bậc học, đối tượng, loại trường, mức hỗ trợ
VIETNAMESE_COMMON = frozenset(
    "bac ban cap chuong cu cuu dai dang dien doi du gia hoc ho khoa ky mien moi mot nam nganh nghien ngoai "
    "nguoi nhan nu nuoc phan phi quoc quy sau si sinh tap te thac thuat tien tieng toan tot trinh tro truong "
    "tu va vien viet".split()
)
# Tên nước đi kèm ("Chevening UK") không phải là phần của tên học bổng
PLACES = frozenset(word for name in (*PLACE_NAMES, *ELSEWHERE) for word in words(plain(name)))
VAGUE = frozenset(map(plain, VAGUE_PLACES))
# Tên bằng viết tắt, ngoài các bằng đã có trong GENERIC
DEGREES = frozenset("dba dphil llb ma meng mpa mph mphil mpp mres".split())
DULL = GENERIC | COMMON | NOUN | VIETNAMESE_COMMON | DEGREES
# Mảnh ngắn hơn thế này mà không phải tên riêng thì quá yếu để đoán: "y" trong "y khoa"
MIN_EVIDENCE = 4
SEGMENTS = re.compile(r"[()–|,“”\"]| - ")
LEADING = re.compile(r"^(học bổng|the) ", re.IGNORECASE)


def places_of(asked: str) -> list[tuple[list[str], Place]]:
    """Các nước nhắc trong tên. Bỏ "International": "international students" không phải là nơi học."""
    found = [(group, read_place(" ".join(group))) for group in places_in(words(asked))]
    return [(group, place) for group, place in found if not place.names <= VAGUE]


def place_words(asked: str) -> set[str]:
    return {plain(word) for group, _ in places_of(asked) for word in group}


class Anchors(NamedTuple):
    # Chữ viết tắt ghi nguyên trong tiêu đề, từ hai chữ cái: "SI", "ANU"
    acronyms: frozenset[str]
    # Đã bỏ dấu
    names: frozenset[str]
    # Chữ không dấu có viết hoa: tên riêng hoặc ngành viết bằng tiếng Anh, chưa đủ để chắc
    capital: frozenset[str]


# Mỗi lượt gọi đọc lại mọi tiêu đề vài lần: nhớ kết quả, vì nó chỉ phụ thuộc chữ của tiêu đề
@lru_cache(maxsize=4096)
def spellings(title: str) -> tuple[frozenset[str], frozenset[str]]:
    """Chữ của tiêu đề, viết có dấu và bỏ dấu."""
    written = frozenset(word.lower() for word in words(title))
    return written, frozenset(map(plain, written))


title_phrase = lru_cache(maxsize=4096)(phrase)


def _is_acronym(word: str) -> bool:
    return sum(char.isupper() for char in word) > 1


def _first_name(tokens: list[str]) -> set[str]:
    """Chữ đầu tiên không phải chữ chung: "The University of Gothenburg ..." là "gothenburg"."""
    first = next((word for word in tokens if plain(word) not in DULL), "")
    return {plain(first)} if first[:1].isupper() else set()


@lru_cache(maxsize=4096)
def read_anchors(title: str) -> Anchors:
    head, *_ = title.split(":")
    names, short = _first_name(words(SEGMENTS.split(head)[0])), set()
    for segment in SEGMENTS.split(LEADING.sub("", title)):
        # "(Chính phủ Anh)", "– Đề án 89": cụm tiếng Việt viết hoa ở đầu một phần
        first = next(iter(words(segment)), "")
        if first[:1].isupper() and not first.isascii():
            names.add(plain(first))
    for segment in SEGMENTS.split(head):
        tokens = words(segment)
        # Sau chữ thường thì đó là vật được nhắc tới: "theo điểm JLPT", "Women in STEM"
        short |= {
            plain(word)
            for before, word in zip(["", *tokens], tokens, strict=False)
            if _is_acronym(word) and not before[:1].islower()
        }
    capital = {word.lower() for word in words(title) if word.isascii() and not word.islower()}
    # "SI" là tên riêng dù "sĩ" bỏ dấu là chữ chung
    names = (names - DULL) | (short - (DULL - VIETNAMESE_COMMON))
    acronyms = {word.lower() for word in words(title) if word.isascii() and _is_acronym(word)}
    return Anchors(
        frozenset(acronyms - (DULL - VIETNAMESE_COMMON) - PLACES),
        frozenset(names - PLACES - PEOPLE_OF),
        frozenset(capital - DULL),
    )


def _same(asked: str, name: str) -> bool:
    """Gõ tắt phần đầu của tên cũng được, như cách so của chatbot."""
    return asked == name or (len(asked) >= MIN_PREFIX and name.startswith(asked))


def is_opening(asked: str, title: str) -> bool:
    """Cụm được hỏi chép nguyên phần đầu tiêu đề, hoặc cả tiêu đề bỏ phần trong ngoặc."""
    core, start = read_title(title).core, phrase(YEAR.sub(" ", asked)).removeprefix(" hoc bong")
    openings = (phrase(LEADING.sub("", YEAR.sub(" ", title).strip())), core.removeprefix(" hoc bong"))
    return len(start.split()) > 1 and any(opening.startswith(start) for opening in openings)


def starts(asked: str, title: str) -> bool:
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


def _own_words(asked: str, acronyms: frozenset[str]) -> list[str]:
    """Chữ của riêng cái tên, đã bỏ dấu: không phải chữ chung, không phải tên nước đi kèm."""
    in_places = place_words(asked)
    tokens = [word for word in words(asked) if plain(word) not in in_places]
    # Chữ có dấu không phải là chữ viết tắt: "sĩ" khác "SI"
    return [plain(word) for word in tokens if plain(word) not in DULL or word.lower() in acronyms]


def is_named(asked: str, title: str) -> bool:
    """Trong chữ được hỏi có tên riêng của học bổng này."""
    acronyms, names, _ = read_anchors(title)
    own = _own_words(asked, acronyms)
    return any(_same(word, name) for word in own for name in names) or starts(asked, title)


def by_initials(asked: str, title: str) -> bool:
    """Chỉ trùng chữ cái đầu, tiêu đề không ghi chữ viết tắt đó: "AIT" với "ARES International Training"."""
    own = (word for word in _own_words(asked, frozenset()) if len(word) >= MIN_ACRONYM)
    return any(abbreviates(word, title) and word not in spellings(title)[1] for word in own)


def may_be_named(asked: str, title: str) -> bool:
    """Có thể là học bổng này: trùng một chữ tiếng Anh viết hoa (là tên, hoặc là ngành), hay chữ cái đầu."""
    acronyms, _, capital = read_anchors(title)
    tokens = {word.lower() for word in words(asked)}
    # Hai chữ cái ("AI") mà không ở chỗ của tên thì thường là ngành
    if any(len(word) >= MIN_ACRONYM for word in tokens & acronyms):
        return True
    return by_initials(asked, title) or any(
        _same(word, name) for word in tokens if len(word) >= MIN_EVIDENCE for name in capital
    )
