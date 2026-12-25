"""Tìm học bổng theo tên người dùng đưa vào công cụ. Dùng lại cách tách chữ của chatbot nhưng chặt hơn.

Chatbot được phép đưa bản gần giống vì còn cả câu hỏi để giải thích. Công cụ chỉ nhận một cái tên: chữ nào của
tên không có trong tiêu đề thì đó là học bổng khác, và nhiều bản cùng mang tên đó thì trả hết để hỏi lại.
"""

from typing import NamedTuple

from chatbot.mcp.name_anchors import (
    KIND,
    NOUN,
    PLACES,
    VIETNAMESE_COMMON,
    is_named,
    may_be_named,
    read_anchors,
    starts,
)
from chatbot.mcp.places import SEPARATORS, known_name, places_in, read_place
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
from chatbot.retrieval.regions import VAGUE_PLACES

VAGUE = frozenset(map(plain, VAGUE_PLACES))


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
        written = {word.lower() for word in words(title)}
        bare = {plain(word) for word in written}
        # Chữ chung mà tiêu đề ghi như chữ viết tắt thì cũng đủ: "SI Scholarship"
        own = special or read_anchors(title).acronyms & set(kept)
        if own and all(word in (bare if word.isascii() else written) for word in kept):
            found.add(key)
    return found


def _holders(asked: str, titles: dict[str, str]) -> set[str]:
    """Mọi học bổng mang tên này."""
    # "kaist han quoc": tên nước gõ không dấu cũng không phải là phần của tên, y như khi gõ có dấu
    in_places = {plain(word) for group in places_in(words(asked)) for word in group}
    terms = Question([asked], ()).terms - NOUN - PLACES - in_places
    covering = _covering(terms, titles) if terms - COMMON else set()
    # Có tiêu đề chứa đủ mọi chữ thì chỉ lấy các bản đó: Question không tính chữ tiếng Việt có dấu
    if whole := _whole_name(asked, titles):
        # Một tiêu đề tình cờ ghi "Nhật Bản" không làm nó thành bản duy nhất của "JEES Nhật Bản"
        verbatim = any(phrase(asked) in phrase(titles[key]) or starts(asked, titles[key]) for key in whole)
        return whole if verbatim or not in_places or len(whole) > 1 else whole | covering
    if terms - COMMON:
        return covering
    # Chỉ có tên nước và chữ chung ("Australia Awards"): để cách so của chatbot xét xem đó có phải tên riêng
    likely = {key: titles[key] for key in find_names([asked], titles).ids}
    if terms:
        return _covering(terms, likely)
    found = {key for key in likely if phrase(asked) in phrase(titles[key])}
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
    for group in places_in(words(asked)):
        place = read_place(" ".join(group))
        # Người hỏi là người Việt: "Chevening Việt Nam" không nói về nơi học
        if "vietnam" in place.names or set(words(plain(" ".join(group)))) <= in_title:
            continue
        if not place.match(country):
            return True
    return False


def find_by_name(
    name: str, titles: dict[str, str], countries: dict[str, str | None] | None = None
) -> NameMatches:
    """Mọi học bổng mang tên này, bản sát tên nhất trước. `countries`: cột nước, để loại bản sai nước."""
    # Chữ hoa hay thường không được làm đổi kết quả
    asked, countries = official_names(name).lower(), countries or {}
    same = [key for key, title in titles.items() if phrase(title) == phrase(asked)]
    if same:
        return NameMatches(same, True)
    if known_name(asked):
        return NameMatches([], False)

    asked_words = set(phrase(asked).split())

    def distance(key: str) -> tuple:
        title_words = set(phrase(titles[key]).split())
        return (len(asked_words - title_words), len(title_words - asked_words), titles[key])

    found = [
        key
        for key in _holders(asked, titles) or _quoted(asked, titles)
        if not _elsewhere(asked, titles[key], countries.get(key))
    ]
    # Một bản đúng tên riêng thì cả nhóm đều đáng hỏi lại, không bớt đi để thành chắc chắn
    named = any(is_named(asked, titles[key]) for key in found)
    likely = found if named else [key for key in found if may_be_named(asked, titles[key])]
    return NameMatches(sorted(likely, key=distance), named)
