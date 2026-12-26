from abc import ABC, abstractmethod
from typing import Any

from app.cache import VectorCache
from app.reasons import build_reasons
from app.schemas import (
    MAX_TEXT_CHARS,
    Profile,
    RankRequest,
    RankResponse,
    RankResult,
    SimilarItem,
    SimilarRequest,
    SimilarResponse,
    SimilarResult,
    SkipCode,
    Skipped,
)

SCORE_DIGITS = 4


# Mục tiêu nặng hơn hiện tại (docs/rankContract.md); kinh nghiệm và giới thiệu lẫn nhiều chữ không liên quan
TARGET_WEIGHT, CURRENT_WEIGHT, FREE_TEXT_WEIGHT = 3.0, 1.0, 0.5


def weighted_parts(profile: Profile) -> list[tuple[str, float]]:
    """Các đoạn có chữ của hồ sơ kèm trọng số, cho ranker chấm riêng từng đoạn."""
    parts = (
        (profile.target.field, TARGET_WEIGHT),
        (profile.current.field, CURRENT_WEIGHT),
        (profile.experience, FREE_TEXT_WEIGHT),
        (profile.bio, FREE_TEXT_WEIGHT),
    )
    return [(text, weight) for text, weight in parts if text and text.strip()]


def profile_query(profile: Profile) -> str:
    # Mục tiêu đứng đầu
    parts = [profile.target.field, profile.current.field, profile.experience, profile.bio]
    return " ".join(part for part in parts if part)


def skip_code(text: str) -> SkipCode | None:
    if not text.strip():
        return "NO_TEXT"
    if len(text) > MAX_TEXT_CHARS:
        return "TOO_LONG"
    return None


def _ordered(results: list) -> list:
    return sorted(results, key=lambda result: (-result.score, result.id))


class Ranker(ABC):
    """Phần chung của mọi cách chấm: bỏ mục thiếu chữ, nhớ vector theo contentHash, xếp thứ tự, cắt."""

    name: str
    ready = True

    def __init__(self, cache: VectorCache | None = None) -> None:
        self._cache = cache if cache is not None else VectorCache()

    @abstractmethod
    def read_text(self, text: str) -> Any:
        """Chữ của học bổng thành dạng để chấm."""

    @abstractmethod
    def read_profile(self, profile: Profile) -> Any:
        """Hồ sơ thành dạng để chấm."""

    @abstractmethod
    def score(self, left: Any, right: Any) -> float:
        """Độ gần nhau, 0–1, không phụ thuộc các mục khác trong lô."""

    @abstractmethod
    def reason_words(self, profile: Profile, item: Any, score: float) -> frozenset[str]:
        """Các từ của học bổng được dùng để viết lý do."""

    def prepare(self, items: list[SimilarItem]) -> None:  # noqa: B027
        """Tính trước cả lô cho cách chấm mà tính từng mục thì chậm. Mặc định không cần."""

    @staticmethod
    def _key(item: SimilarItem) -> tuple[str, str]:
        return (item.id, item.contentHash)

    def _item(self, item: SimilarItem) -> Any:
        return self._cache.get_or_compute(self._key(item), lambda: self.read_text(item.text))

    def rank(self, request: RankRequest) -> RankResponse:
        profile, query = request.profile, self.read_profile(request.profile)
        self.prepare([item for item in request.items if not skip_code(item.text)])
        results: list[RankResult] = []
        skipped: list[Skipped] = []
        for item in request.items:
            code = skip_code(item.text)
            if code:
                skipped.append(Skipped(id=item.id, code=code))
                continue
            value = self._item(item)
            score = round(self.score(query, value), SCORE_DIGITS)
            reasons = None
            if request.options.explain:
                reasons = build_reasons(profile, item, self.reason_words(profile, value, score))
            results.append(RankResult(id=item.id, score=score, reasons=reasons))
        return RankResponse(
            model=self.name, results=_ordered(results)[: request.options.limit], skipped=skipped
        )

    def similar(self, request: SimilarRequest) -> SimilarResponse:
        if skip_code(request.item.text):
            return SimilarResponse(model=self.name, results=[])
        candidates = [each for each in request.candidates if not skip_code(each.text)]
        self.prepare([request.item, *candidates])
        base = self._item(request.item)
        results = [
            SimilarResult(id=candidate.id, score=round(self.score(base, self._item(candidate)), SCORE_DIGITS))
            for candidate in candidates
        ]
        return SimilarResponse(model=self.name, results=_ordered(results)[: request.options.limit])
