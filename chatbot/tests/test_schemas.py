import pytest
from pydantic import ValidationError

from chatbot.schemas.chat import MAX_HISTORY_MESSAGES, ChatRequest


def test_minimal_request_fills_defaults():
    request = ChatRequest.model_validate({"message": "chào"})
    assert request.history == []
    assert request.profile.certificates == []


def test_unknown_fields_are_ignored():
    request = ChatRequest.model_validate({"message": "chào", "email": "a@b.c", "profile": {"bio": "x"}})
    assert "email" not in request.model_dump()
    assert "bio" not in request.profile.model_dump()


@pytest.mark.parametrize(
    "body",
    [
        {"message": ""},
        {"message": "x" * 2001},
        {"message": "x", "history": [{"role": "user", "content": "a"}] * (MAX_HISTORY_MESSAGES + 1)},
        {"message": "x", "history": [{"role": "system", "content": "a"}]},
        {"message": "x", "profile": {"gpa": 5}},
    ],
)
def test_invalid_request_rejected(body):
    with pytest.raises(ValidationError):
        ChatRequest.model_validate(body)
