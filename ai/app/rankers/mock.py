import math

from app.rankers.base import Ranker, profile_query
from app.schemas import Profile
from app.text import tokenize


class MockRanker(Ranker):
    """Chấm theo số từ trùng: kết quả xác định, không tải model. Dùng cho dev, CI và file mẫu hợp đồng."""

    name = "mock-1"

    def read_text(self, text: str) -> frozenset[str]:
        return tokenize(text)

    def read_profile(self, profile: Profile) -> frozenset[str]:
        return tokenize(profile_query(profile))

    def score(self, left: frozenset[str], right: frozenset[str]) -> float:
        # Cosine trên tập từ: luôn trong 0–1, không cần ánh xạ thêm
        if not left or not right:
            return 0.0
        return len(left & right) / math.sqrt(len(left) * len(right))

    def reason_words(self, profile: Profile, item: frozenset[str], score: float) -> frozenset[str]:
        return item
