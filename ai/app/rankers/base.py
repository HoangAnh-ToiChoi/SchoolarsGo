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


def profile_query(profile: Profile) -> str:
    # Mục tiêu đứng đầu; ranker có trọng số tự nhân theo từng trường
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
    def reason_words(self, profile: Profile, item: Any) -> frozenset[str]:
        """Các từ của học bổng được dùng để viết lý do."""

    def _item(self, item: SimilarItem) -> Any:
        return self._cache.get_or_compute((item.id, item.contentHash), lambda: self.read_text(item.text))

    def rank(self, request: RankRequest) -> RankResponse:
        profile, query = request.profile, self.read_profile(request.profile)
        results: list[RankResult] = []
        skipped: list[Skipped] = []
        for item in request.items:
            code = skip_code(item.text)
            if code:
                skipped.append(Skipped(id=item.id, code=code))
                continue
            value = self._item(item)
            score = round(self.score(query, value), SCORE_DIGITS)
            explain = request.options.explain
            reasons = build_reasons(profile, item, self.reason_words(profile, value)) if explain else None
            results.append(RankResult(id=item.id, score=score, reasons=reasons))
        return RankResponse(
            model=self.name, results=_ordered(results)[: request.options.limit], skipped=skipped
        )

    def similar(self, request: SimilarRequest) -> SimilarResponse:
        if skip_code(request.item.text):
            return SimilarResponse(model=self.name, results=[])
        base = self._item(request.item)
        results = [
            SimilarResult(id=candidate.id, score=round(self.score(base, self._item(candidate)), SCORE_DIGITS))
            for candidate in request.candidates
            if not skip_code(candidate.text)
        ]
        return SimilarResponse(model=self.name, results=_ordered(results)[: request.options.limit])
