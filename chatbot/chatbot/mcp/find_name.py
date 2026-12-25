"""Tìm học bổng theo tên người dùng đưa vào công cụ. Dùng lại cách tách chữ của chatbot nhưng chặt hơn.

Chatbot được phép đưa bản gần giống vì còn cả câu hỏi để giải thích. Công cụ chỉ nhận một cái tên: chữ nào của
tên không có trong tiêu đề thì đó là học bổng khác, và nhiều bản cùng mang tên đó thì trả hết để hỏi lại.
"""

import re
from typing import NamedTuple

from chatbot.mcp.name_anchors import (
    DULL,
    KIND,
    NOUN,
    PLACES,
    VAGUE,
    VIETNAMESE_COMMON,
    is_named,
    is_opening,
    may_be_named,
    place_words,
    places_of,
    read_anchors,
    spellings,
    starts,
    title_phrase,
)
from chatbot.mcp.places import SEPARATORS, known_name
from chatbot.retrieval.name_match import (
    ASIDE,
    MIN_ACRONYM,
    YEAR,
    Question,
    abbreviates,
    find_names,
    matches,
    official_names,
    phrase,
    read_title,
)
from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.name_words import COMMON, GENERIC, LINK_WORDS

# Để "si" còn lại chỉ có thể là chữ viết tắt "SI"
DEGREE = re.compile(r"\b(thac|tien|bac) si\b")


class NameMatches(NamedTuple):
    """`sure`: tên được hỏi có tên riêng của học bổng. Một id mà không `sure` thì phải hỏi lại."""

    ids: list[str]
    sure: bool


def _abbreviated(term: str, title: str) -> bool:
    """Một, hai chữ cái thì trùng với quá nhiều tên: "y" không phải là "Yonsei"."""
    return len(term) >= MIN_ACRONYM and abbreviates(term, title)


def _covering(terms: set[str], titles: dict[str, str]) -> set[str]:
    """Tiêu đề có đủ các chữ. Đã có tiêu đề ghi đúng "GLOBE" thì "GLOBED" không tính là khớp."""
    found = set(titles)
    for term in terms:
        exact = {key for key, title in titles.items() if term in read_title(title).words}
        found &= exact or {
            key
            for key, title in titles.items()
            if matches(term, read_title(title).words, set()) or _abbreviated(term, title)
        }
    return found


def _whole_name(asked: str, titles: dict[str, str]) -> set[str]:
    """Tiêu đề có mọi chữ của tên, kể cả chữ tiếng Việt và số ("Đề án 89", "Chính phủ Ý").

    Chữ gõ có dấu phải trùng cả dấu: "án" không phải là "an" trong một tiêu đề tiếng Anh.
    """
    asked = YEAR.sub(" ", asked)
    kept = [
        word.lower() for word in words(asked) if plain(word) not in LINK_WORDS | KIND or not word.isascii()
    ]
    kept = [word for word in kept if word not in ("học", "bổng")]
    special = {plain(word) for word in kept} - GENERIC - COMMON - PLACES - VIETNAMESE_COMMON
    if known_name(" ".join(kept)):
        return set()
    found = set()
    for key, title in titles.items():
        written, bare = spellings(title)
        # Chữ chung mà tiêu đề ghi như chữ viết tắt thì cũng đủ: "SI Scholarship"
        own = special or read_anchors(title).acronyms & set(kept)
        if own and all(word in (bare if word.isascii() else written) for word in kept):
            found.add(key)
    return found


def _without_common(asked: str, in_places: set[str], titles: dict[str, str]) -> str:
    """Bỏ chữ chung nhưng giữ tên nước: "chính phủ Nhật thạc sĩ" vẫn phải là của Nhật."""
    dull = DULL - COMMON - in_places
    own = [word for word in words(asked) if plain(word) not in dull]
    acronyms = set().union(*(read_anchors(title).acronyms for title in titles.values())) if not own else set()
    return " ".join(own or [word for word in words(asked) if word in acronyms])


def _holders(asked: str, titles: dict[str, str]) -> set[str]:
    """Mọi học bổng mang tên này."""
    # "kaist han quoc": tên nước gõ không dấu cũng không phải là phần của tên, y như khi gõ có dấu
    in_places = place_words(asked)
    terms = Question([asked], ()).terms - NOUN - PLACES - in_places
    # "thac si eiffel": chữ chung gõ không dấu cũng vậy. Chỉ có "SI" thì đó là tên
    terms = terms - VIETNAMESE_COMMON or terms
    # Có tiêu đề chứa đủ mọi chữ thì chỉ lấy các bản đó: Question không tính chữ tiếng Việt có dấu
    found = _whole_name(asked, titles) or _whole_name(_without_common(asked, in_places, titles), titles)
    found = found or (_covering(terms, titles) if terms - COMMON else set())
    if found:
        return found
    # Chỉ có tên nước và chữ chung ("Australia Awards"): để cách so của chatbot xét xem đó có phải tên riêng
    likely = {key: titles[key] for key in find_names([asked], titles).ids}
    if terms:
        return _covering(terms, likely)
    found = {key for key in likely if phrase(asked) in title_phrase(titles[key])}
    if in_places and set(phrase(asked).split()) - in_places - KIND:
        # "Japan Study Support": tên nước đi với chữ chung, trùng phần đầu tiêu đề
        found |= {key for key, title in titles.items() if starts(asked, title)}
    return found


def _quoted(asked: str, titles: dict[str, str]) -> set[str]:
    """Tên dài hơn tiêu đề ("UK Government Chevening Scholarship"). Phần chung phải là của riêng một bản:
    "DAAD Helmut-Schmidt-Programme Leipzig" không phải là bản "(Đại học Passau)"."""
    quoted = find_names([asked], titles).quoted
    return {
        key for key in quoted if len(quoted) == 1 and _holders(ASIDE.sub(" ", titles[key]), titles) == {key}
    }


def _elsewhere(asked: str, title: str, country: str | None) -> bool:
    """Tên kèm một nước khác hẳn: "Chevening Nhật Bản" không phải là Chevening của Anh."""
    listed = {plain(part.strip()) for part in SEPARATORS.split(country or "")} - {""}
    if not listed or listed & VAGUE:
        return False
    in_title = set(words(plain(title)))
    for group, place in places_of(asked):
        # Người hỏi là người Việt: "Chevening Việt Nam" không nói về nơi học
        if "vietnam" in place.names or set(words(plain(" ".join(group)))) <= in_title:
            continue
        if not place.match(country):
            return True
    return False


def _is_whole_name(asked: str, title: str) -> bool:
    """Cụm được hỏi chép nguyên một phần tiêu đề, nên chữ chung và tên nước trong đó cũng là của tên."""
    in_places = place_words(asked)
    name = " ".join(word for word in words(YEAR.sub(" ", asked)) if plain(word) not in KIND)
    if not any(plain(word) in DULL - KIND - in_places for word in words(asked)):
        # "Chính phủ Ý": không có chữ chung nào
        return phrase(name) in title_phrase(title)
    without_places = " ".join(word for word in words(asked) if plain(word) not in in_places)
    return is_opening(asked, title) or is_opening(without_places, title)


def _same_name(asked: str, titles: dict[str, str]) -> set[str]:
    """Các bản cùng tên riêng, khi bỏ chữ chung và tên nước: "thạc sĩ DAAD" không phải là tên của bản duy nhất
    viết chữ "Thạc sĩ", vì các bản khác viết MSc, MA."""
    in_places = place_words(asked)
    own = " ".join(word for word in words(asked) if plain(word) not in DULL | in_places)
    return _holders(own, titles) if own else set()


def find_by_name(
    name: str, titles: dict[str, str], countries: dict[str, str | None] | None = None
) -> NameMatches:
    """Mọi học bổng mang tên này, bản sát tên nhất trước. `countries`: cột nước, để loại bản sai nước."""
    # Chữ hoa hay thường không được làm đổi kết quả
    asked, countries = DEGREE.sub(r"\1 sĩ", official_names(name).lower()), countries or {}
    whole = phrase(asked)
    same = [key for key, title in titles.items() if title_phrase(title) == whole]
    if same:
        return NameMatches(same, True)
    if known_name(asked):
        return NameMatches([], False)

    asked_words = set(phrase(asked).split())

    def distance(key: str) -> tuple:
        title_words = set(title_phrase(titles[key]).split())
        return (len(asked_words - title_words), len(title_words - asked_words), titles[key])

    def in_country(keys: set[str]) -> set[str]:
        return {key for key in keys if not _elsewhere(asked, titles[key], countries.get(key))}

    found = in_country(_holders(asked, titles) or _quoted(asked, titles))
    # Một bản đúng tên riêng thì cả nhóm đều đáng hỏi lại, không bớt đi để thành chắc chắn
    named = any(is_named(asked, titles[key]) for key in found)
    if named and len(found) == 1 and not _is_whole_name(asked, titles[next(iter(found))]):
        found |= in_country(_same_name(asked, titles))
    likely = found if named else [key for key in found if may_be_named(asked, titles[key])]
    return NameMatches(sorted(likely, key=distance), named)
