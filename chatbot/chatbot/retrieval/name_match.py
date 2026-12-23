"""Tìm học bổng được gọi tên trong câu hỏi, cho nhánh SQL (bộ lọc của LLM không có trường tên).

Chỉ so chữ với tiêu đề, không gọi model. Tên riêng giữ nguyên khi dịch, nên một chữ chỉ được coi là tên khi có
ở cả câu tiếng Việt lẫn câu tiếng Anh ("Uppsala"). Chữ hiếm trong mọi tiêu đề nặng hơn chữ chung ("Global").
"""

import math
import re
import unicodedata
from collections import Counter
from collections.abc import Iterable, Sequence
from functools import lru_cache
from itertools import zip_longest
from typing import NamedTuple

# Chữ thường có ở quá số tiêu đề này thì không đủ nhận ra một học bổng. Chữ viết hoa là tên riêng ("JEES") thì
# vẫn tính, dù một quỹ có nhiều học bổng
RARE_TITLES = 3
MAX_MATCHES = 5
# Bỏ tiêu đề kém hẳn tiêu đề khớp nhất: "Uppsala Global" không kéo theo mọi học bổng có chữ "Global"
KEEP_RATIO = 0.6
# Chữ tiếng Việt chỉ phân định các tiêu đề cùng tên riêng: "JEES diện học tập" với các học bổng JEES khác
VIETNAMESE_WEIGHT = 0.25
# Nhiều học bổng cùng tên chung: bản đứng đầu phải hơn bản kế chừng này mới coi là được hỏi đích danh
CLEAR_LEAD = 0.5
MIN_PREFIX = 5
MIN_ACRONYM = 3
WORD = re.compile(r"[^\W_]+")
YEAR = re.compile(r"\b20\d\d\b")
ASIDE = re.compile(r"\([^)]*\)")
LINK_WORDS = frozenset("a an and at by for from in of on or the to with".split())
GENERIC = LINK_WORDS | frozenset(
    "academic admission amount annual application applications apply available award awards bachelor "
    "benefits best bsc college complete cost country coverage criteria date deadline degree doctoral each "
    "eligibility eligible fee fees fellow fellows fellowship fellowships financial free full fully fund "
    "funded funding gpa grant grants guide how ielts information institute international list llm ma "
    "master masters mba minimum month msc new next nominated number open opportunity partial per phd "
    "postgraduate program programme programmes programs requirement requirements scholar scholars "
    "scholarship scholarships school score stipend student students studies study support tuition "
    "undergraduate universities university updated vietnam vietnamese what when which who year years your "
    # Âm tiết tiếng Việt không dấu, có cả trong câu hỏi lẫn tiêu đề tiếng Việt
    "anh bao cao cho chi du gia giao hay hoa khi khoa minh nam qua quan sau sinh tham thi trao trong "
    "trung".split()
)


def plain(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(char for char in text if unicodedata.category(char) != "Mn")


def words(text: str) -> list[str]:
    # Bỏ sở hữu cách trước khi tách: "Master's" không để lại chữ "s"
    return WORD.findall(re.sub(r"['’]s\b", "", unicodedata.normalize("NFC", text)))


class Question:
    """Chữ trong câu hỏi, đọc từ các bản viết của nó (tiếng Việt, tiếng Anh)."""

    def __init__(self, texts: Sequence[str], places: Iterable[str]) -> None:
        self.places = {word for place in places for word in words(plain(place))}
        parts = [
            {token for token in words(text) if token.isascii() and not token.isdigit()} for text in texts
        ]
        everywhere = (
            set.intersection(*({token.lower() for token in part} for part in parts)) if parts else set()
        )
        tokens = set().union(*parts)
        self.texts = texts
        # Tên nước vẫn cộng điểm: "Global Korea Scholarship" phải hơn mọi học bổng có chữ "Global"
        self.terms = {token.lower() for token in tokens} - GENERIC
        self.shared = everywhere - GENERIC - self.places
        self.capital = {token.lower() for token in tokens if not token.islower()}
        acronyms = {token.lower() for token in tokens if token.isupper() and len(token) >= MIN_ACRONYM}
        self.acronyms = acronyms & self.shared
        self.unknown: set[str] = set()
        accented = {token.lower() for text in texts for token in words(text) if not token.isascii()}
        self.vietnamese = accented - {"học", "bổng"}


# Tên quen gọi khác hẳn tên trong dữ liệu
ALIASES = {
    re.compile(r"\bstipendium hungaricum\b", re.IGNORECASE): "Hungarian Government Scholarship",
    re.compile(r"\bholland scholarships?\b", re.IGNORECASE): "NL Scholarship",
}


def official_names(text: str) -> str:
    for alias, name in ALIASES.items():
        text = alias.sub(name, text)
    return text


def phrase(text: str) -> str:
    """Chữ thường không dấu, cách nhau một dấu cách, để tìm tiêu đề nguyên văn trong câu hỏi."""
    return f" {' '.join(words(plain(text)))} "


class TitleParts(NamedTuple):
    words: frozenset[str]
    # Bỏ năm và phần trong ngoặc, để tìm tiêu đề nguyên văn trong câu hỏi
    core: str
    # Chữ đầu của từng từ: "2027 Kingdom of Lorem Nation" là "kln"
    initials: str


# Mỗi lượt chat đọc lại vài trăm tiêu đề hai lần: nhớ kết quả, vì nó chỉ phụ thuộc chữ của tiêu đề
@lru_cache(maxsize=4096)
def read_title(title: str) -> TitleParts:
    kept = [word for word in words(plain(title)) if word not in LINK_WORDS and not word.isdigit()]
    return TitleParts(
        words=frozenset(word.lower() for word in words(title)) - GENERIC,
        core=phrase(YEAR.sub(" ", ASIDE.sub(" ", title))),
        initials="".join(word[0] for word in kept),
    )


def quoted_titles(texts: Sequence[str], titles: dict[str, str]) -> set[str]:
    """Tiêu đề nằm trọn trong câu hỏi. Tiêu đề ngắn nằm trong một tiêu đề khác cũng khớp thì bỏ."""
    asked = [phrase(YEAR.sub(" ", text)) for text in texts]
    cores = {key: read_title(title).core for key, title in titles.items()}
    found = {
        key: core
        for key, core in cores.items()
        if any(core in text for text in asked) and set(core.split()) - GENERIC
    }
    return {key for key, core in found.items() if not any(core != o and core in o for o in found.values())}


def abbreviates(term: str, title: str) -> bool:
    """Chỉ tính từ đầu tên: "MBA" nằm giữa chữ đầu của một tên dài chỉ là trùng nhầm."""
    return read_title(title).initials.startswith(term)


plain_word = lru_cache(maxsize=8192)(plain)


def matches(term: str, title_words: frozenset[str]) -> set[str]:
    """Trùng hẳn thì thôi, không có mới xét tiền tố ("VelaUni") và chữ có dấu của tiếng khác ("Québec")."""
    if term in title_words:
        return {term}
    if len(term) < MIN_PREFIX:
        return set()
    return {word for word in title_words if word.startswith(term) or plain_word(word) == term}


class TitleIndex:
    """Chữ của mọi tiêu đề và độ hiếm của từng chữ."""

    def __init__(self, titles: dict[str, str]) -> None:
        self.titles = titles
        self.words = {key: read_title(title).words for key, title in titles.items()}
        self.frequency = Counter(word for found in self.words.values() for word in found)

    def weight(self, found: Iterable[str]) -> float:
        return math.log(1 + len(self.titles) / min(self.frequency[word] for word in found))

    def hits(self, question: Question) -> dict[str, dict[str, set[str]]]:
        """Mỗi tiêu đề: chữ nào của câu hỏi khớp chữ nào. Đã có tiêu đề ghi "GLOBE" thì không lấy "GLOBED"."""
        found = {
            key: {term: hit for term in question.terms if (hit := matches(term, title_words))}
            for key, title_words in self.words.items()
        }
        exact = {term for hits in found.values() for term, hit in hits.items() if term in hit}
        return {
            key: {term: hit for term, hit in hits.items() if term in hit or term not in exact}
            for key, hits in found.items()
        }


class Candidate:
    """Một tiêu đề: điểm của từng chữ khớp, và chữ nào trong đó là tên riêng."""

    def __init__(self, index: TitleIndex, key: str, hits: dict[str, set[str]], question: Question) -> None:
        self.weights = {term: index.weight(hit) for term, hit in hits.items()}
        own = {word for word in index.words[key] if word.isascii() and not word.isdigit()}
        self.coverage = len(own & set().union(*hits.values())) / len(own) if own else 0.0
        rare = {term for term, hit in hits.items() if min(index.frequency[w] for w in hit) <= RARE_TITLES}
        self.names = question.shared & (rare | (hits.keys() & question.capital))
        if not self.names & rare and question.unknown:
            # "Breakthrough Energy": chữ nhận ra được tên không có ở tiêu đề nào, chỉ trùng chữ chung "Energy"
            self.names = set()
        if self.coverage == 1 and len(own - question.places) > 1:
            # Tên bị dịch ở một bản viết ("Chính phủ Hoàng gia Thái") nhưng bản kia nhắc trọn tiêu đề
            self.names = set(hits)
        for term in question.acronyms - index.frequency.keys():
            if abbreviates(term, index.titles[key]):
                self.weights[term] = math.log(1 + len(index.titles))
                self.names.add(term)
        alike = sum(index.weight([word]) for word in index.words[key] & question.vietnamese)
        self.evidence = sum(self.weights.values()) + VIETNAMESE_WEIGHT * alike
        self.tie_break = self.coverage + VIETNAMESE_WEIGHT * alike

    def score(self, explained: set[str]) -> float:
        """0 khi mọi tên riêng của tiêu đề này đã có tiêu đề khác giải thích."""
        if self.names <= explained:
            return 0.0
        return sum(weight for term, weight in self.weights.items() if term not in explained)


class Names(NamedTuple):
    """`ids` xếp từ khớp nhất. `family`: câu chỉ nhắc tên chung của nhiều học bổng, như "DAAD"."""

    ids: list[str]
    family: bool = False
    # Tiêu đề được chép nguyên văn vào câu hỏi
    quoted: frozenset[str] = frozenset()
    # Mọi chữ riêng của tiêu đề đều có trong câu hỏi: "Oxford" với "University of Oxford Scholarships"
    covered: frozenset[str] = frozenset()
    # Chữ viết hoa có ở mọi bản viết của câu hỏi mà không có ở tiêu đề nào ("Yenching")
    unknown: frozenset[str] = frozenset()


def find_names(texts: Iterable[str], titles: dict[str, str], places: Iterable[str] = ()) -> Names:
    """Các học bổng được gọi tên. `places` là tên nước: đã có bộ lọc riêng nên một mình nó không tính là tên.

    Câu so sánh nhắc nhiều tên: chọn nhóm khớp nhất, bỏ các chữ nhóm đó đã giải thích, rồi tìm tiếp.
    """
    question, index = Question([text for text in texts if text.strip()], places), TitleIndex(titles)
    hits = index.hits(question)
    known = {term for found_terms in hits.values() for term in found_terms}
    known |= {term for term in question.acronyms if any(abbreviates(term, t) for t in titles.values())}
    question.unknown = (question.shared & question.capital) - known
    found = {key: Candidate(index, key, terms, question) for key, terms in hits.items()}
    quoted = quoted_titles(question.texts, titles)
    # Tiêu đề chép nguyên văn vào câu hỏi thì chắc chắn là nó, không cần so điểm
    groups = [sorted(quoted)] if quoted else []
    explained = {term for key in quoted for term in found[key].weights}
    while len(groups) < MAX_MATCHES:
        scores = {key: candidate.score(explained) for key, candidate in found.items()}
        best = max(scores.values(), default=0.0)
        if best <= 0:
            break
        group = [key for key, score in scores.items() if score >= best * KEEP_RATIO]
        group.sort(key=lambda key: scores[key] + found[key].tie_break, reverse=True)
        first = found[group[0]]
        if first.coverage == 1:
            # Tên được nhắc trọn vẹn: bản thiếu một chữ của tên đó là học bổng khác cùng trường
            group = [key for key in group if first.weights.keys() <= found[key].weights.keys()]
        groups.append(group)
        explained |= {term for key in group for term in found[key].weights}
    # Mỗi tên được nhắc có một đại diện trước, bản gần giống xếp sau
    ids = list(dict.fromkeys(key for place in zip_longest(*groups) for key in place if key))
    covered = frozenset(key for key in ids if found[key].coverage == 1)
    if quoted or len(ids) <= MAX_MATCHES:
        return Names(
            ids[:MAX_MATCHES], quoted=frozenset(quoted), covered=covered, unknown=frozenset(question.unknown)
        )
    points = sorted((found[key].evidence for key in groups[0]), reverse=True)
    clear = len(points) == 1 or points[0] - points[1] >= CLEAR_LEAD
    return Names(ids[:MAX_MATCHES] if clear else ids, family=not clear, covered=covered)


def match_names(texts: Iterable[str], titles: dict[str, str], places: Iterable[str] = ()) -> list[str]:
    return find_names(texts, titles, places).ids[:MAX_MATCHES]
