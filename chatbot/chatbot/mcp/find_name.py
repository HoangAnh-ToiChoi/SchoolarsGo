"""Tìm học bổng theo tên người dùng đưa vào công cụ. Dùng lại cách so tên của chatbot nhưng chặt hơn.

Chatbot được phép đưa bản gần giống vì còn cả câu hỏi để giải thích. Công cụ chỉ nhận một cái tên: chữ nào của
tên không có trong tiêu đề thì đó là học bổng khác.
"""

from chatbot.retrieval.name_match import (
    MAX_MATCHES,
    Question,
    abbreviates,
    find_names,
    matches,
    official_names,
    phrase,
    read_title,
)
from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.regions import ELSEWHERE, PLACE_NAMES

# "hoc bong Chevening" gõ không dấu
NOUN = frozenset(("hoc", "bong"))
# Tên nước đi kèm ("Chevening UK") không phải là phần của tên học bổng
PLACES = frozenset(word for name in (*PLACE_NAMES, *ELSEWHERE) for word in words(plain(name)))


def _covers(title: str, terms: set[str]) -> bool:
    title_words = read_title(title).words
    return all(matches(term, title_words, set()) or abbreviates(term, title) for term in terms)


def find_by_name(name: str, titles: dict[str, str]) -> list[str]:
    """Id các học bổng mang tên này, tối đa 5. Một id nghĩa là chắc chắn; rỗng là không có."""
    asked = official_names(name)
    same = [key for key, title in titles.items() if phrase(title) == phrase(asked)]
    if same:
        return same[:MAX_MATCHES]

    names = find_names([asked], titles)
    if len(names.quoted) == 1:
        return list(names.quoted)
    needed = Question([asked], ()).terms - NOUN - PLACES
    if not needed:
        # Chỉ có tên nước và chữ chung ("Australia Awards"): tiêu đề phải chứa đúng cụm đó
        return [key for key in names.ids if phrase(asked) in phrase(titles[key])][:MAX_MATCHES]
    return [key for key in names.ids if _covers(titles[key], needed)][:MAX_MATCHES]
