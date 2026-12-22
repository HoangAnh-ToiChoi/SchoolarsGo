"""Dựng dữ liệu v2. Học bổng trong test là bịa."""

from datetime import date

from chatbot.data.prepare import prepare
from chatbot.enrich.v2rows import finish_chunk, flatten, last_deadline, restore_links, to_row

TODAY = date(2026, 12, 23)
OLD = {
    "id": "a", "slug": "alba", "title": "Alba 2026", "country": "Sweden", "degree": "Master",
    "summary": "Học bổng cũ.", "deadline": "2027-01-15", "source_url": "https://blog.example/a",
    "updated_at": "2026-12-01",
}  # fmt: skip
RECORD = {
    "scholarshipId": "a", "title": "Alba 2027", "country": "Sweden", "provider": None,
    "degrees": ["Bachelor", "Master"], "cycle": "2027", "eligibleForVietnam": True,
    "deadlines": [{"date": "2027-02-01", "appliesTo": ""}, {"date": "2027-03-01", "appliesTo": "Y khoa"}],
    "minGpa": [{"value": 7.0, "scale": 10, "appliesTo": ""}], "officialUrl": "https://uni.example/a",
    "amounts": [{"value": 10, "unit": "%", "appliesTo": ""}, {"value": 20, "unit": "%", "appliesTo": "giỏi"}],
}  # fmt: skip


def key_info(record: dict, old: dict | None, texts: dict | None = None):
    chunks, _ = prepare([to_row(record, old, texts or {}, TODAY)], None, TODAY)
    chunk = next(chunk for chunk in chunks if chunk.chunkId.endswith("#keyInfo"))
    return finish_chunk(chunk, record, old is not None)


def test_approved_values_win_and_lines_keep_every_value_with_its_scope():
    chunk = key_info(RECORD, OLD)
    assert "Hạn nộp: 01/02/2027; 01/03/2027 (Y khoa)" in chunk.text
    assert "Bậc học: Cử nhân (Bachelor), Thạc sĩ (Master)" in chunk.text
    assert "Giá trị: 10%; 20% (giỏi)" in chunk.text and "Người Việt nộp được: Có" in chunk.text
    assert "Mọi bậc học" not in chunk.text and "15/01/2027" not in chunk.text
    assert chunk.deadline == "2027-02-01" and chunk.degree == "Any"
    assert chunk.url == "/scholarships/alba"


def test_unapproved_record_keeps_old_data():
    blank = {"scholarshipId": "a", "title": "Alba 2026", "country": "Sweden"}
    row = to_row(blank, OLD, {}, TODAY)
    assert (row.deadline, row.degree, row.summary) == ("2027-01-15", "Master", "Học bổng cũ.")


def test_new_award_links_to_its_official_page_and_uses_only_verified_text():
    texts = {
        "benefits": {"value": ["Miễn học phí"], "quoteVerified": True},
        "eligibility": {"value": ["Tuổi dưới 30"], "quoteVerified": False},
    }
    row = to_row(RECORD, None, texts, TODAY)
    assert row.benefits == "- Miễn học phí" and row.eligibility is None and row.min_gpa == 2.8
    assert key_info(RECORD, None, texts).url == "https://uni.example/a"


def test_scoped_only_deadlines_keep_the_award_open_until_the_last_one():
    scoped = [{"date": "2027-01-05", "appliesTo": "Luật"}, {"date": "2027-04-01", "appliesTo": "Y"}]
    assert last_deadline({"deadlines": scoped}) == "2027-04-01"
    assert last_deadline({}) is None


def test_flatten_never_lets_a_waiting_value_through():
    fields = {
        "cycle": {"status": "autoApproved", "value": "2027", "sources": ["https://uni.example/a"]},
        "deadlines": {"status": "pending", "value": None, "sources": []},
        "degrees": {"status": "unsure", "value": ["PhD"], "sources": []},
    }
    record = {"scholarshipId": "a", "title": "Alba", "fields": fields}
    flat = flatten(record, OLD)
    assert flat["cycle"] == "2027" and flat["reviewStatus"] == "autoApproved"
    assert "deadlines" not in flat and "degrees" not in flat
    assert flatten({**record, "fields": {}}, OLD)["reviewStatus"] == "pending"


def test_links_are_shown_as_published_and_erasmus_is_international():
    merged = {**RECORD, "officialUrl": "https://uni.example/a", "applicationUrl": None}
    shown = restore_links(merged, {"officialUrl": "https://www.uni.example/a/", "applicationUrl": None})
    assert shown["officialUrl"] == "https://www.uni.example/a/" and shown["applicationUrl"] is None
    award = {"scholarshipId": "b", "title": "Erasmus Mundus ALBA: Vela", "country": None}
    assert to_row(award, None, {}, TODAY).country == "International"
