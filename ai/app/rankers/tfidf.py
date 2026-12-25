import json
import math
import unicodedata
from collections import Counter
from pathlib import Path

from app.cache import VectorCache
from app.rankers.base import Ranker
from app.schemas import Profile
from app.text import TOKEN, tokenize

IDF_FILE = Path(__file__).with_name("tfidfIdf.json")
# Mục tiêu nặng hơn hiện tại (docs/rankContract.md); kinh nghiệm và giới thiệu lẫn nhiều chữ không liên quan
TARGET_WEIGHT, CURRENT_WEIGHT, FREE_TEXT_WEIGHT = 3.0, 1.0, 0.5
# Từ có trong hơn 1/10 số tiêu đề ("scholarship", "of", "master") không đủ riêng để viết lý do
COMMON_SHARE = 0.1
# Tên ngành nào cũng có thể chứa các từ này: data science không gần political science. Đã về gốc từ
GENERIC_WORDS = frozenset(
    "science study research technology applied general advanced program programme".split()
)
# Từ trùng phải chiếm ít nhất chừng này trọng số của ngành: "engineering" chưa đủ cho mechanical engineering
FIELD_SHARE = 0.5

Vector = dict[str, float]


def _root(word: str) -> str:
    """Bỏ số nhiều tiếng Anh: hồ sơ ghi "life sciences", tiêu đề ghi "Life Science"."""
    if len(word) <= 3 or not word.isascii() or word.endswith(("ss", "us", "is")):
        return word
    if word.endswith("ies"):
        return f"{word[:-3]}y"
    return word.removesuffix("s")


def roots(text: str) -> list[str]:
    # NFC: chữ Việt gõ tổ hợp và dựng sẵn phải là cùng một từ
    return [_root(word) for word in TOKEN.findall(unicodedata.normalize("NFC", text).lower())]


class TfidfRanker(Ranker):
    """Cosine TF-IDF. IDF đọc từ file dựng sẵn (scripts/build_idf.py): tính theo lô thì cùng một học bổng có
    điểm khác nhau ở mỗi lô, bên gọi không gộp được."""

    # "cosine": điểm là cosine của hai vector không âm nên đã nằm trong 0–1, không ánh xạ thêm
    name = "tfidf-cosine-1"

    def __init__(self, cache: VectorCache | None = None) -> None:
        super().__init__(cache)
        corpus = json.loads(IDF_FILE.read_text(encoding="utf-8"))
        self._documents: int = corpus["documents"]
        self._counts: dict[str, int] = corpus["counts"]

    def _idf(self, word: str) -> float:
        return math.log((self._documents + 1) / (self._counts.get(word, 0) + 1))

    def _unit(self, weights: Vector) -> Vector:
        # fsum không phụ thuộc thứ tự cộng, nên chạy lại ở tiến trình khác vẫn ra đúng số đó
        length = math.sqrt(math.fsum(weight * weight for weight in weights.values()))
        return {word: weight / length for word, weight in weights.items()} if length else {}

    def read_text(self, text: str) -> Vector:
        counts = Counter(roots(text))
        return self._unit({word: (1 + math.log(count)) * self._idf(word) for word, count in counts.items()})

    def read_profile(self, profile: Profile) -> Vector:
        parts = (
            (profile.target.field, TARGET_WEIGHT),
            (profile.current.field, CURRENT_WEIGHT),
            (profile.experience, FREE_TEXT_WEIGHT),
            (profile.bio, FREE_TEXT_WEIGHT),
        )
        # Từ có ở nhiều trường thì lấy trường nặng nhất
        weights: Vector = {}
        for text, weight in parts:
            for word in roots(text or ""):
                weights[word] = max(weights.get(word, 0.0), weight)
        return self._unit({word: weight * self._idf(word) for word, weight in weights.items()})

    def score(self, left: Vector, right: Vector) -> float:
        total = math.fsum(left[word] * right[word] for word in left.keys() & right.keys())
        # Hai vector trùng nhau có thể ra 1.0000000000000002
        return min(total, 1.0)

    def _specific(self, text: str | None) -> dict[str, str]:
        """Từ đủ riêng để làm lý do: chữ nguyên dạng → gốc từ."""
        words = {word: _root(word) for word in tokenize(unicodedata.normalize("NFC", text or ""))}
        most = COMMON_SHARE * self._documents
        return {
            word: root
            for word, root in words.items()
            if root not in GENERIC_WORDS and self._counts.get(root, 0) <= most
        }

    def _is_near(self, field: dict[str, str], item: Vector) -> bool:
        total = math.fsum(self._idf(root) for root in field.values())
        shared = math.fsum(self._idf(root) for root in field.values() if root in item)
        return total > 0 and shared >= FIELD_SHARE * total

    def reason_words(self, profile: Profile, item: Vector) -> frozenset[str]:
        # Lý do so theo chữ nguyên dạng trong hồ sơ, nên trả lại chữ đó thay vì gốc từ
        field = self._specific(profile.target.field)
        # Chưa đủ gần ngành thì bỏ hẳn các từ của ngành, kể cả khi kinh nghiệm cũng nhắc tới
        words = field if self._is_near(field, item) else {}
        words |= {
            word: root for word, root in self._specific(profile.experience).items() if word not in field
        }
        return frozenset(word for word, root in words.items() if root in item)
