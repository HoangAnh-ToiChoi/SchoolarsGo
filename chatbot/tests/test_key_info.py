from chatbot.data.chunk import key_info_chunk
from chatbot.data.clean import clean_scholarship
from chatbot.data.key_info import key_info_text
from chatbot.schemas.data import ScholarshipRow
from tests.conftest import fixture_id


def row(**fields) -> ScholarshipRow:
    return ScholarshipRow(id="s-1", title="Chevening", updated_at="2026-12-01T00:00:00Z", **fields)


def test_full_row_in_vietnamese():
    text = key_info_text(
        row(
            provider="FCDO",
            country="United Kingdom",
            degree="Master",
            deadline="2027-11-05",
            min_gpa=3.0,
            min_ielts=6.5,
            amount=18000,
            currency="GBP",
            coverage="Full",
            source_url="https://example.org/chevening",
        ),
        "Chevening",
    )
    assert text.splitlines() == [
        "Học bổng: Chevening",
        "Đơn vị cấp: FCDO",
        "Quốc gia: United Kingdom",
        "Bậc học: Thạc sĩ (Master)",
        "Hạn nộp: 05/11/2027 (nhận hồ sơ tới hết ngày, giờ Việt Nam)",
        "GPA tối thiểu: 3/4.0",
        "IELTS tối thiểu: 6.5",
        "Giá trị: 18,000 GBP",
        "Phạm vi tài trợ: Toàn phần (Full)",
        "Nguồn: https://example.org/chevening",
    ]


def test_empty_fields_are_skipped_but_unknown_deadline_is_stated():
    assert key_info_text(row(), "Chevening").splitlines() == ["Học bổng: Chevening", "Hạn nộp: chưa công bố"]


def test_unknown_vocabulary_kept_as_is():
    text = key_info_text(row(degree="Diploma", coverage="Tuition Only", min_gpa=3.25), "X")
    assert "Bậc học: Diploma" in text
    assert "Phạm vi tài trợ: Tuition Only" in text
    assert "GPA tối thiểu: 3.25/4.0" in text


def test_deadline_with_timezone_uses_vietnam_day():
    assert "Hạn nộp: 21/12/2026" in key_info_text(row(deadline="2026-12-20T17:00:00Z"), "X")


def test_key_info_chunk_metadata():
    item = clean_scholarship(row(slug="chevening", country="United Kingdom", degree="Master"))
    chunk = key_info_chunk(item)
    assert chunk.chunkId == "scholarship:s-1#keyInfo"
    assert chunk.text.startswith("Chevening › Thông tin chính\n\nHọc bổng: Chevening")
    assert (chunk.kind, chunk.country, chunk.degree, chunk.url) == (
        "scholarship",
        "United Kingdom",
        "Master",
        "/scholarships/chevening",
    )


def test_needs_review_scholarship_only_gets_key_info(chunks, prepared):
    _, report = prepared
    needs_review = report.needsReviewIds[0]
    ids = [chunk.chunkId for chunk in chunks if chunk.scholarshipId == needs_review]
    assert ids == [f"scholarship:{needs_review}#keyInfo"]
    assert sum(chunk.chunkId.endswith("#keyInfo") for chunk in chunks) == report.indexed
    assert fixture_id("09") in report.needsReviewIds


def test_scraped_sentence_in_provider_is_dropped():
    text = key_info_text(
        row(provider="CECS will receive a 100% tuition scholarship, together with an annual stipend " * 2),
        "X",
    )
    assert "Đơn vị cấp" not in text
