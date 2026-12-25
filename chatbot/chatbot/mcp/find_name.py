"""Tìm học bổng theo tên người dùng đưa vào công cụ. Dùng lại cách tách chữ của chatbot nhưng chặt hơn.

Chatbot được phép đưa bản gần giống vì còn cả câu hỏi để giải thích. Công cụ chỉ nhận một cái tên: chữ nào của
tên không có trong tiêu đề thì đó là học bổng khác, và nhiều bản cùng mang tên đó thì trả hết để hỏi lại.
"""

from chatbot.mcp.places import known_name
from chatbot.retrieval.name_match import (
    ASIDE,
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
from chatbot.retrieval.regions import ELSEWHERE, PLACE_NAMES

# "hoc bong Chevening" gõ không dấu
NOUN = frozenset(("hoc", "bong"))
# Chữ chỉ loại, tiêu đề có hay không cũng vẫn là học bổng đó
KIND = NOUN | frozenset(
    "award awards fellowship fellowships grant grants program programme programmes programs scholarship "
    "scholarships".split()
)
# Chữ chỉ bậc học, đối tượng, mức hỗ trợ: "học bổng toàn phần" không phải là tên của học bổng nào
VIETNAMESE_COMMON = frozenset(
    "bac ban cap cuu dai dien doi du gia hoc ho khoa ky mien moi mot nam nganh nghien ngoai nguoi nhan nuoc "
    "phan phi quoc sau si sinh tap te thac thuat tien tieng toan tot tro truong tu va vien viet".split()
)
# Tên nước đi kèm ("Chevening UK") không phải là phần của tên học bổng
PLACES = frozenset(word for name in (*PLACE_NAMES, *ELSEWHERE) for word in words(plain(name)))


def _covering(terms: set[str], titles: dict[str, str]) -> set[str]:
    """Tiêu đề có đủ các chữ. Đã có tiêu đề ghi đúng "GLOBE" thì "GLOBED" không tính là khớp."""
    found = set(titles)
    for term in terms:
        exact = {key for key, title in titles.items() if term in read_title(title).words}
        found &= exact or {
            key
            for key, title in titles.items()
            if matches(term, read_title(title).words, set()) or abbreviates(term, title)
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
    special = {plain(word) for word in kept} - GENERIC - COMMON - PLACES - NOUN - VIETNAMESE_COMMON
    if not special or known_name(" ".join(kept)):
        return set()
    found = set()
    for key, title in titles.items():
        written = {word.lower() for word in words(title)}
        bare = {plain(word) for word in written}
        if all(word in (bare if word.isascii() else written) for word in kept):
            found.add(key)
    return found


def _holders(asked: str, titles: dict[str, str]) -> set[str]:
    """Mọi học bổng mang tên này."""
    # Có tiêu đề chứa đủ mọi chữ thì chỉ lấy các bản đó: Question không tính chữ tiếng Việt có dấu
    if whole := _whole_name(asked, titles):
        return whole
    terms = Question([asked], ()).terms - NOUN - PLACES
    if terms - COMMON:
        return _covering(terms, titles)
    # Chỉ có tên nước và chữ chung ("Australia Awards"): để cách so của chatbot xét xem đó có phải tên riêng
    likely = {key: titles[key] for key in find_names([asked], titles).ids}
    if terms:
        return _covering(terms, likely)
    return {key for key in likely if phrase(asked) in phrase(titles[key])}


def _quoted(asked: str, titles: dict[str, str]) -> set[str]:
    """Tên dài hơn tiêu đề ("UK Government Chevening Scholarship"). Phần chung phải là của riêng một bản:
    "DAAD Helmut-Schmidt-Programme Leipzig" không phải là bản "(Đại học Passau)"."""
    quoted = find_names([asked], titles).quoted
    return {
        key for key in quoted if len(quoted) == 1 and _holders(ASIDE.sub(" ", titles[key]), titles) == {key}
    }


def find_by_name(name: str, titles: dict[str, str]) -> list[str]:
    """Id mọi học bổng mang tên này, bản sát tên nhất trước. Một id là chắc chắn, rỗng là không có."""
    asked = official_names(name)
    same = [key for key, title in titles.items() if phrase(title) == phrase(asked)]
    if same:
        return same

    asked_words = set(phrase(asked).split())

    def distance(key: str) -> tuple:
        title_words = set(phrase(titles[key]).split())
        return (len(asked_words - title_words), len(title_words - asked_words), titles[key])

    return sorted(_holders(asked, titles) or _quoted(asked, titles), key=distance)
