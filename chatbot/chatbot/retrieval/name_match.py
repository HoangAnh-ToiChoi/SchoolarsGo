"""Tìm học bổng được gọi tên trong câu hỏi, cho nhánh SQL (bộ lọc của LLM không có trường tên).

Chỉ so chữ với tiêu đề, không gọi model. Một chữ đáng tin khi hiếm trong toàn bộ tiêu đề ("Uppsala");
chữ chung ("Global", "Research") chỉ giúp xếp hạng giữa các tiêu đề đã có chữ hiếm.
"""

import math
import re
import unicodedata
from collections import Counter
from collections.abc import Iterable

# Chữ xuất hiện ở quá số tiêu đề này thì không đủ nhận ra một học bổng (3: một chương trình có vài bản ghi)
RARE_TITLES = 3
MAX_MATCHES = 3
# Bỏ tiêu đề kém hẳn tiêu đề khớp nhất: "Uppsala Global" không kéo theo mọi học bổng có chữ "Global"
KEEP_RATIO = 0.6
MIN_PREFIX = 5
MIN_ACRONYM = 3
WORD = re.compile(r"[^\W_]+")
LINK_WORDS = frozenset("a an and at by for from in of on or the to with".split())
GENERIC = LINK_WORDS | frozenset(
    "academic admission amount annual application applications apply available award awards bachelor "
    "benefits best college complete cost country coverage criteria date deadline degree doctoral each "
    "eligibility eligible fee fees fellowship fellowships financial free full fully fund funded funding "
    "gpa grant grants guide how ielts information institute international list master masters minimum "
    "month new next nominated number open opportunity partial per phd postgraduate program programme "
    "programmes programs requirement requirements scholar scholars scholarship scholarships school "
    "score stipend student students studies study support tuition undergraduate universities university "
    "updated what when which who year years your".split()
)


def plain(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(char for char in text if unicodedata.category(char) != "Mn")


def words(text: str) -> list[str]:
    # Bỏ sở hữu cách trước khi tách: "Master's" không để lại chữ "s"
    return WORD.findall(re.sub(r"['’]s\b", "", text))


def query_words(texts: Iterable[str]) -> tuple[set[str], set[str]]:
    """(chữ thường, chữ viết tắt). Chữ có dấu tiếng Việt bị bỏ: "sĩ" bỏ dấu sẽ trùng tên "SI Scholarship"."""
    tokens = [token for text in texts for token in words(text) if token.isascii() and not token.isdigit()]
    acronyms = {token.lower() for token in tokens if len(token) >= MIN_ACRONYM and token.isupper()}
    return {token.lower() for token in tokens} - GENERIC, acronyms - GENERIC


def initials(title: str) -> str:
    return "".join(word[0] for word in words(plain(title)) if word not in LINK_WORDS)


def title_hits(titles: dict[str, str], asked: set[str], acronyms: set[str]) -> dict[str, dict[str, float]]:
    """Mỗi tiêu đề: chữ nào trong câu hỏi khớp và nặng bao nhiêu; chỉ giữ tiêu đề khớp chữ hiếm / viết tắt."""
    vocabulary = {key: set(words(plain(title))) - GENERIC for key, title in titles.items()}
    frequency = Counter(word for title_words in vocabulary.values() for word in title_words)
    found = {}
    for key, title_words in vocabulary.items():
        hits, named = {}, False
        for term in asked:
            matched = [
                w for w in title_words if w == term or (len(term) >= MIN_PREFIX and w.startswith(term))
            ]
            if matched:
                rarest = min(frequency[word] for word in matched)
                hits[term] = math.log(1 + len(titles) / rarest)
                named = named or rarest <= RARE_TITLES
        for term in acronyms:
            if term not in hits and term in initials(titles[key]):
                hits[term], named = math.log(1 + len(titles)), True
        if named:
            found[key] = hits
    return found


def match_names(texts: Iterable[str], titles: dict[str, str], places: Iterable[str] = ()) -> list[str]:
    """Id các học bổng được gọi tên. `places` là tên nước: đã có bộ lọc riêng nên không tính là tên.

    Câu so sánh nhắc nhiều tên: chọn nhóm khớp nhất, bỏ các chữ nhóm đó đã giải thích, rồi tìm tiếp.
    """
    asked, acronyms = query_words(texts)
    asked -= {word for place in places for word in words(plain(place))}
    hits = title_hits(titles, asked, acronyms)
    chosen: list[str] = []
    explained: set[str] = set()
    while len(chosen) < MAX_MATCHES:
        scores = {
            key: sum(weight for term, weight in terms.items() if term not in explained)
            for key, terms in hits.items()
            if key not in chosen
        }
        best = max(scores.values(), default=0.0)
        if best <= 0:
            break
        ranked = sorted(scores, key=lambda key: scores[key], reverse=True)
        group = [key for key in ranked if scores[key] >= best * KEEP_RATIO]
        chosen += group
        explained |= {term for key in group for term in hits[key]}
    return chosen[:MAX_MATCHES]
