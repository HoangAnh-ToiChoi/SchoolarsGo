"""Trích chương trình học: mỗi giá trị phải được chính câu trích của nó chứng minh."""

import json

import httpx
import pytest

from chatbot.enrich.ask import BudgetReached, Ledger
from chatbot.enrich.programs import MAX_PROGRAMS, ProgramsOutput, checked, extract_page, extract_page_api

URL = "https://uni.edu/courses/data"
TEXT = """# MSc Data Science
University of Example. Tuition for international students is £24,000 per year.
Home students pay £11,000 per year. IELTS 6.5 overall is required. Minimum GPA 75 out of 100.
| Intake | Deadline |
| September 2027 | 30 June 2027 |
Applicants submit two references."""
ITEM = {
    "url": URL,
    "sha256": "h",
    "crawledAt": "2026-12-23T00:00:00+00:00",
    "scholarshipIds": ["s1"],
    "text": TEXT,
}


def program(**changes) -> dict:
    values = {
        "name": {"quote": "MSc Data Science", "value": "MSc Data Science"},
        "university": {"quote": "University of Example", "value": "University of Example"},
        "degree": {"quote": "MSc Data Science", "value": "Master"},
        "tuition": {
            "quote": "Tuition for international students is £24,000 per year",
            "value": 24000, "currency": "GBP", "period": "year",
        },
        "intake": {"quote": "September 2027", "value": "Tháng 9/2027"},
        "minIelts": {"quote": "IELTS 6.5 overall is required", "value": 6.5},
        "minGpa": {"quote": "Minimum GPA 75 out of 100", "value": 75, "scale": 100},
        "deadline": {"quote": "September 2027 | 30 June 2027", "value": "2027-06-30"},
        "requirements": [{"quote": "submit two references", "value": "Hai thư giới thiệu"}],
    }  # fmt: skip
    return values | changes


def run(*programs):
    return checked(ProgramsOutput.model_validate({"programs": list(programs)}), TEXT)


def test_proven_values_are_kept_with_their_quotes():
    kept, issues = run(program())
    assert issues == []
    assert kept[0]["tuition"] == {"value": 24000, "currency": "GBP", "period": "year"}
    assert kept[0]["deadline"] == {"value": "2027-06-30"} and kept[0]["requirements"] == [
        "Hai thư giới thiệu"
    ]
    assert set(kept[0]["evidence"]) == {
        "name", "university", "degree", "tuition", "intake", "minIelts", "minGpa", "deadline", "requirements",
    }  # fmt: skip


def tuition(quote, value, currency="GBP"):
    return {"quote": quote, "value": value, "currency": currency, "period": "year"}


@pytest.mark.parametrize(
    ("field", "item", "reason"),
    [
        ("tuition", tuition("Home students pay £11,000 per year", 11000), "bản xứ"),
        ("tuition", tuition("Tuition for international students is £24,000", 20000), "số tiền"),
        ("tuition", tuition("Tuition for international students is £24,000", 24000, "USD"), "đơn vị tiền"),
        ("tuition", tuition("International tuition costs £24,000", 24000), "nguyên văn"),
        ("minIelts", {"quote": "IELTS 6.5 overall", "value": 7}, "số 7"),
        ("minIelts", {"quote": "Minimum GPA 75 out of 100", "value": 75}, "thang IELTS"),
        ("minGpa", {"quote": "Minimum GPA 75 out of 100", "value": 75, "scale": 4}, "vượt thang"),
        ("intake", {"quote": "September 2027", "value": "Tháng 9/2028"}, "năm"),
        ("deadline", {"quote": "30 June 2027", "value": "sớm"}, "ngày"),
        ("deadline", {"quote": "30 June 2027", "value": "2027-06-15"}, "ngày"),
    ],
)
def test_unproven_value_is_dropped_but_program_stays(field, item, reason):
    kept, issues = run(program(**{field: item}))
    assert kept[0][field] is None and field not in kept[0]["evidence"]
    assert len(issues) == 1 and field in issues[0] and reason in issues[0]


def test_invented_name_drops_the_program_and_duplicates_merge():
    invented = program(name={"quote": "MSc Data Science", "value": "MSc Robotics"})
    kept, issues = run(invented, program(), program())
    assert [item["name"] for item in kept] == ["MSc Data Science"] and "MSc Robotics" in issues[0]


def ollama(*contents) -> tuple[httpx.Client, list]:
    replies, bodies = iter(contents), []

    def handler(request):
        bodies.append(json.loads(request.content))
        return httpx.Response(200, json={"message": {"content": next(replies)}, "total_duration": 1e9})

    return httpx.Client(base_url="http://ollama", transport=httpx.MockTransport(handler)), bodies


def test_broken_json_is_retried_once_then_reported():
    client, bodies = ollama("{", json.dumps({"programs": [program()]}))
    row = extract_page(client, "m", ITEM)
    assert len(row["programs"]) == 1 and len(row["calls"]) == 2
    assert "programs" in bodies[0]["format"]["properties"]
    client, _ = ollama("{", "{")
    row = extract_page(client, "m", ITEM)
    assert row["programs"] is None and "sai khuôn" in row["issues"][0] and "text" not in row


def groq(*replies):
    left, bodies = iter(replies), []

    def handler(request):
        bodies.append(json.loads(request.content))
        usage = {"prompt_tokens": 3000, "completion_tokens": 1000}
        return httpx.Response(200, json={"choices": [{"message": {"content": next(left)}}], "usage": usage})

    return httpx.Client(base_url="http://api/v1/", transport=httpx.MockTransport(handler)), bodies


def test_groq_path_logs_cost_and_stops_at_the_budget(tmp_path):
    client, bodies = groq(json.dumps({"programs": [program()] * (MAX_PROGRAMS + 1)}))
    ledger = Ledger(tmp_path / "spend.jsonl", 0.001)
    row = extract_page_api(client, ledger, "openai/gpt-oss-120b", ITEM)
    assert len(row["programs"]) == 1 and row["calls"][0]["usd"] == pytest.approx(0.0017)
    with pytest.raises(BudgetReached):
        extract_page_api(client, ledger, "openai/gpt-oss-120b", ITEM)
    # Chế độ strict: mọi object đóng, mọi trường bắt buộc, không có ràng buộc độ dài / định dạng
    schema = json.dumps(bodies[0]["response_format"]["json_schema"]["schema"])
    assert not any(key in schema for key in ("maxLength", "maxItems", '"format"', '"default"'))
    for name, shape in bodies[0]["response_format"]["json_schema"]["schema"]["$defs"].items():
        assert shape["additionalProperties"] is False and set(shape["required"]) == set(
            shape["properties"]
        ), name


def test_groq_unusable_answers_mark_the_page_failed(tmp_path):
    client, _ = groq("{", "{", "{", "{")
    row = extract_page_api(client, Ledger(tmp_path / "s", 1), "openai/gpt-oss-120b", ITEM)
    assert row["programs"] is None and row["calls"][0]["usd"] > 0
