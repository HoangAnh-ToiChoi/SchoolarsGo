from app.cache import VectorCache
from app.rankers.mock import MockRanker
from app.schemas import RankRequest, SimilarRequest


def rank_request(contract, **options) -> RankRequest:
    payload = contract("rankRequest.json")
    payload["options"].update(options)
    return RankRequest.model_validate(payload)


def test_rank_matches_contract_example(contract):
    response = MockRanker().rank(rank_request(contract))
    assert response.model_dump(exclude_none=True) == contract("rankResponse.json")


def test_similar_matches_contract_example(contract):
    request = SimilarRequest.model_validate(contract("similarRequest.json"))
    response = MockRanker().similar(request)
    assert response.model_dump() == contract("similarResponse.json")


def test_explain_false_drops_reasons(contract):
    response = MockRanker().rank(rank_request(contract, explain=False))
    assert all(result.reasons is None for result in response.results)


def test_limit_keeps_top_results(contract):
    response = MockRanker().rank(rank_request(contract, limit=1))
    assert [result.id for result in response.results] == ["00000000-0000-4000-8000-000000000001"]


def test_equal_scores_are_ordered_by_id(contract):
    payload = contract("rankRequest.json")
    first = payload["items"][0]
    payload["items"] = [{**first, "id": "b"}, {**first, "id": "a"}]
    response = MockRanker().rank(RankRequest.model_validate(payload))
    assert [result.id for result in response.results] == ["a", "b"]


def test_too_long_text_is_skipped(contract):
    payload = contract("rankRequest.json")
    payload["items"][0]["text"] = "x" * 2001
    response = MockRanker().rank(RankRequest.model_validate(payload))
    assert {"id": payload["items"][0]["id"], "code": "TOO_LONG"} in [s.model_dump() for s in response.skipped]


def test_cache_reused_across_calls(contract):
    cache = VectorCache()
    ranker = MockRanker(cache=cache)
    ranker.rank(rank_request(contract))
    ranker.rank(rank_request(contract))
    assert len(cache) == 2
