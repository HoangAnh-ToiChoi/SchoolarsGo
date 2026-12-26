from collections.abc import Hashable, Sequence

# Thiết kế mục 3: gộp RRF với k = 60 (giá trị chuẩn của bài báo RRF gốc)
RRF_K = 60


def rrf_fuse(rankings: Sequence[Sequence[Hashable]], k: int = RRF_K) -> list[Hashable]:
    """Gộp nhiều danh sách xếp hạng (câu gốc, câu viết lại VI, câu EN): điểm = Σ 1 / (k + hạng)."""
    scores: dict[Hashable, float] = {}
    for ranking in rankings:
        for rank, key in enumerate(ranking, start=1):
            scores[key] = scores.get(key, 0.0) + 1.0 / (k + rank)
    # sorted ổn định: điểm bằng nhau giữ thứ tự xuất hiện đầu tiên
    return sorted(scores, key=lambda key: scores[key], reverse=True)
