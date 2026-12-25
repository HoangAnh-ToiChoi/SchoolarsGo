from app.rankers.base import Ranker
from app.rankers.embed import EmbedRanker
from app.rankers.mock import MockRanker
from app.rankers.tfidf import TfidfRanker

RANKERS: dict[str, type[Ranker]] = {"mock": MockRanker, "tfidf": TfidfRanker, "embed": EmbedRanker}


def build_ranker(name: str) -> Ranker:
    ranker_class = RANKERS.get(name)
    # Tên lạ thì dừng lúc khởi động thay vì chạy nhầm model
    if ranker_class is None:
        raise ValueError(f"RANK_MODEL không hỗ trợ: {name}")
    return ranker_class()
