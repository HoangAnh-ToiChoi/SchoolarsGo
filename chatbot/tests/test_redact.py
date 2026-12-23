from datetime import date

import pytest

from chatbot.llm.prompt import answer_messages
from chatbot.llm.redact import EMAIL_MASK, ID_MASK, PHONE_MASK, redact_pii
from chatbot.llm.understand_prompt import understand_messages
from chatbot.schemas.chat import ChatRequest
from tests.conftest import TODAY


@pytest.mark.parametrize(
    "text",
    [
        "gọi 0912345678 nhé",
        "số em 0912 345 678",
        "số em 091.234.5678",
        "số em 091-234-5678",
        "liên hệ +84 912 345 678",
        "liên hệ +84912345678",
        "liên hệ 84912345678",
        "bàn 028 3829 1234",
        "số em 0912345678.",
        "liên hệ (+84) 912 345 678",
        "liên hệ (84) 912345678",
        "liên hệ +84 (0) 912 345 678",
        "liên hệ (+84)0912345678",
        "bàn (028) 3829 1234",
    ],
)
def test_masks_vietnamese_phone_numbers(text):
    masked = redact_pii(text)
    assert PHONE_MASK in masked
    assert not any(ch.isdigit() for ch in masked.replace(PHONE_MASK, ""))


@pytest.mark.parametrize("text", ["mail em: an.nguyen+hb@gmail.com", "gửi a_b@truong.edu.vn giúp"])
def test_masks_email(text):
    masked = redact_pii(text)
    assert EMAIL_MASK in masked and "@" not in masked


@pytest.mark.parametrize(
    "text",
    [
        "CCCD 079123456789",
        "CMND của em là 123456789",
        "hộ chiếu C1234567",
        "passport B12345678",
        "CCCD 001 203 012 345",
    ],
)
def test_masks_id_numbers(text):
    assert ID_MASK in redact_pii(text)


@pytest.mark.parametrize(
    "text",
    [
        "GPA 3.4 có đủ không",
        "GPA 3,6/4 thì sao",
        "IELTS 6.5 hoặc 7.0",
        "TOEFL 100",
        "kỳ nhập học 2026, 2027",
        "hạn 31/12/2026",
        "hạn 03.12.2026 09:30",
        "hạn 2026-12-31",
        "trị giá 25.000 USD",
        "học phí 1.000.000.000 VND",
        "học bổng 100000000 VND mỗi năm",
        "học bổng 840.000.000 đồng",
        "id 550e8400-e29b-41d4-a716-446655440000",
        "id 01234567-0912-3456-7890-123456789012",
        "kỳ (2026) 2027 2028",
        "khoảng (84) suất, 900 USD",
        "học phí 100 000 000 000 VND",
        "xem /scholarships/hoc-bong-chevening-2027",
    ],
)
def test_keeps_scores_dates_money_and_ids(text):
    assert redact_pii(text) == text


def test_understand_prompt_masks_question_and_history():
    request = ChatRequest.model_validate(
        {
            "message": "email em là a@b.com, IELTS 6.5",
            "history": [
                {"role": "user", "content": "số em 0912345678"},
                {"role": "assistant", "content": "Mình ghi nhận CCCD 079123456789"},
            ],
        }
    )
    content = understand_messages(request, date(2026, 12, 22))[-1]["content"]
    assert "a@b.com" not in content and "0912345678" not in content and "079123456789" not in content
    assert EMAIL_MASK in content and PHONE_MASK in content and ID_MASK in content
    assert "IELTS 6.5" in content


def test_answer_prompt_masks_question_and_history():
    request = ChatRequest.model_validate(
        {
            "message": "gọi +84 912 345 678 được không, GPA 3,6/4",
            "history": [{"role": "user", "content": "mail a@b.com"}],
        }
    )
    messages = answer_messages(request, [], TODAY)
    assert messages[1]["content"] == f"mail {EMAIL_MASK}"
    assert PHONE_MASK in messages[-1]["content"] and "GPA 3,6/4" in messages[-1]["content"]
