import math

from app.cache import VectorCache
from app.rankers.base import profile_query, skip_code
from app.reasons import build_reasons
from app.schemas import (
    RankRequest,
    RankResponse,
    RankResult,
    SimilarItem,
    SimilarRequest,
    SimilarResponse,
    SimilarResult,
    Skipped,
)
from app.text import tokenize

SCORE_DIGITS = 4


def overlap_score(left: frozenset[str], right: frozenset[str]) -> float:
    # Cosine trên tập từ: luôn trong 0–1, không cần ánh xạ thêm
    if not left or not right:
        return 0.0
    shared = len(left & right)
    return shared / math.sqrt(len(left) * len(right))


class MockRanker:
    """Chấm theo số từ trùng: kết quả xác định, không tải model. Dùng cho dev, CI và file mẫu hợp đồng."""

    name = "mock-1"
    ready = True

    def __init__(self, cache: VectorCache | None = None) -> None:
        self._cache = cache if cache is not None else VectorCache()

    def _item_tokens(self, item: SimilarItem) -> frozenset[str]:
        key = (item.id, item.contentHash)
        return self._cache.get_or_compute(key, lambda: tokenize(item.text))

    def rank(self, request: RankRequest) -> RankResponse:
        query = tokenize(profile_query(request.profile))
        results: list[RankResult] = []
        skipped: list[Skipped] = []
        for item in request.items:
            code = skip_code(item.text)
            if code:
                skipped.append(Skipped(id=item.id, code=code))
                continue
            tokens = self._item_tokens(item)
            score = round(overlap_score(query, tokens), SCORE_DIGITS)
            reasons = build_reasons(request.profile, item, tokens) if request.options.explain else None
            results.append(RankResult(id=item.id, score=score, reasons=reasons))
        ordered = sorted(results, key=lambda result: (-result.score, result.id))
        return RankResponse(model=self.name, results=ordered[: request.options.limit], skipped=skipped)

    def similar(self, request: SimilarRequest) -> SimilarResponse:
        if skip_code(request.item.text):
            return SimilarResponse(model=self.name, results=[])
        base = self._item_tokens(request.item)
        results = []
        for candidate in request.candidates:
            if skip_code(candidate.text):
                continue
            score = round(overlap_score(base, self._item_tokens(candidate)), SCORE_DIGITS)
            results.append(SimilarResult(id=candidate.id, score=score))
        ordered = sorted(results, key=lambda result: (-result.score, result.id))
        return SimilarResponse(model=self.name, results=ordered[: request.options.limit])
