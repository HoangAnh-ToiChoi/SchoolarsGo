from app.rankers.mock import MockRanker

RANKERS = {"mock": MockRanker}


def build_ranker(name: str) -> MockRanker:
    ranker_class = RANKERS.get(name)
    # tfidf / embed thêm ở Phần 4; tên lạ thì dừng lúc khởi động thay vì chạy nhầm model
    if ranker_class is None:
        raise ValueError(f"RANK_MODEL không hỗ trợ: {name}")
    return ranker_class()
