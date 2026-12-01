import pytest
from pydantic import ValidationError

from app.schemas import RankRequest, SimilarRequest


def test_rank_request_contract_parses(contract):
    request = RankRequest.model_validate(contract("rankRequest.json"))
    assert len(request.items) == 3
    assert request.profile.target.field == "data science"
    assert request.items[0].requirements.minIelts == 6.5


def test_similar_request_contract_parses(contract):
    request = SimilarRequest.model_validate(contract("similarRequest.json"))
    assert request.item.id.endswith("0001")
    assert len(request.candidates) == 2


def test_unknown_fields_are_ignored(contract):
    payload = contract("rankRequest.json")
    payload["profile"]["newSignal"] = 1
    payload["items"][0]["newField"] = "x"
    request = RankRequest.model_validate(payload)
    assert "newSignal" not in request.profile.model_dump()
    assert "newField" not in request.items[0].model_dump()


def test_profile_text_over_limit_is_rejected(contract):
    payload = contract("rankRequest.json")
    payload["profile"]["experience"] = "a" * 1001
    with pytest.raises(ValidationError):
        RankRequest.model_validate(payload)


def test_gpa4_out_of_range_is_rejected(contract):
    payload = contract("rankRequest.json")
    payload["profile"]["gpa4"] = 4.5
    with pytest.raises(ValidationError):
        RankRequest.model_validate(payload)
