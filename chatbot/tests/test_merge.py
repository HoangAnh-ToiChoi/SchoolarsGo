"""Chuẩn hóa định dạng, gộp trùng và metadata cho dữ liệu nhiều nguồn."""

import json

from chatbot.cli.main import main
from chatbot.enrich import normalize as norm
from chatbot.enrich.merge import merge_records, normalize_record

URL = "https://www.chevening.org/scholarships/"


def raw(**changes) -> dict:
    base = {
        "title": "Chevening Scholarships 2027",
        "country": "UK",
        "degrees": ["master"],
        "cycle": "2027/2028",
        "officialUrl": URL,
        "reviewStatus": "pending",
    }
    return {**base, **changes}


def merged(*items: tuple[dict, str]) -> list[dict]:
    return merge_records([normalize_record(item, source) for item, source in items])


def test_formats():
    assert norm.iso_date("15 January 2027") == norm.iso_date("15/01/2027") == "2027-01-15"
    assert norm.iso_date("sometime in 2027") is None
    assert (norm.currency("A$"), norm.currency("£"), norm.currency("eur"), norm.currency("?")) == (
        "AUD", "GBP", "EUR", None,
    )  # fmt: skip
    assert norm.degrees(["Thạc sĩ", "Doctoral", "PhD"]) == ["Master", "PhD"]
    assert norm.country("Hàn Quốc") == "South Korea"
    assert norm.canonical_url("http://www.a.org/x/?utm_source=fb&id=2#top") == "https://a.org/x?id=2"
    assert norm.gpa_on_four(8.0, 10) == 3.2 and norm.gpa_on_four(8.0, None) is None
    assert norm.review_status("machine") == "pending"


def test_unreadable_values_are_reported_not_guessed():
    record = normalize_record(
        raw(deadlines=[{"date": "early spring"}], applicationUrl="apply online"), "official"
    )
    assert record["deadlines"] == [] and record["applicationUrl"] is None
    assert len(record["issues"]) == 2


def test_same_scholarship_from_two_sources_is_merged_and_approved_wins():
    approved = raw(reviewStatus="approved", deadlines=[{"date": "2027-11-03"}])
    listing = raw(
        title="Chevening Scholarship 2027 (Fully Funded) | UK",
        country="United Kingdom",
        deadlines=[{"date": "2027-11-05"}],
        sourceUrl="https://list.example.com/chevening",
    )
    (record,) = merged((listing, "aggregator"), (approved, "official"))
    assert record["reviewStatus"] == "approved" and record["deadlines"][0]["date"] == "2027-11-03"
    assert record["meta"]["mergedFrom"] == 2 and len(record["meta"]["sourceUrls"]) == 2
    assert record["meta"]["contentHash"] and record["meta"]["sourceType"] == "official"


def test_missing_field_is_filled_only_from_same_cycle_and_status():
    old = raw(cycle="2025/2026", deadlines=[{"date": "2025-11-04"}])
    (record,) = merged((raw(), "official"), (old, "official"))
    assert record["deadlines"] == []
    (record,) = merged((raw(reviewStatus="approved"), "official"), (raw(benefits=["Học phí"]), "official"))
    assert record["benefits"] in (None, [])
    (record,) = merged((raw(), "official"), (raw(benefits=["Học phí"]), "aggregator"))
    assert record["benefits"] == ["Học phí"]


def test_different_scholarships_on_one_page_or_degree_stay_apart():
    page = "https://uni.example.edu/scholarships"
    two = merged(
        (raw(title="Vice Chancellor Excellence Award", officialUrl=page), "official"),
        (raw(title="Humanitarian Bursary", officialUrl=page), "official"),
    )
    assert len(two) == 2
    assert len(merged((raw(), "official"), (raw(degrees=["PhD"]), "official"))) == 2
    assert len(merged((raw(), "official"), (raw(country="Japan"), "official"))) == 2


def test_same_page_with_disjoint_degrees_stays_apart():
    page = "https://www.studyinkorea.go.kr"
    pair = merged(
        (
            raw(title="Global Korea Scholarship - Bậc đại học", degrees=["Bachelor"], officialUrl=page),
            "official",
        ),
        (
            raw(title="Global Korea Scholarship - Sau đại học", degrees=["Master"], officialUrl=page),
            "official",
        ),
    )
    assert len(pair) == 2


def test_two_funds_listed_on_one_page_stay_apart():
    names = (
        "Học bổng Vega Corporation cho du học sinh (JEES)",
        "Học bổng Alba Tsusho cho du học sinh (JEES)",
    )
    assert len(merged(*((raw(title=name), "official") for name in names))) == 2
    page = "https://uni.example.edu/scholarships"
    names = ("Vega School – Scholarship for Bright Minds", "Vega School – Scholarship for Bold Ideas")
    pair = [raw(title=name, officialUrl=page) for name in names]
    assert len(merged(*((item, "official") for item in pair))) == 2
    # Tên chỉ dài hơn tên kia, hoặc trang tổng hợp viết lại tên: vẫn là một học bổng
    longer = raw(title=f"{names[0]} (MSc)", officialUrl=page)
    assert len(merged((pair[0], "official"), (longer, "official"))) == 1
    reworded = raw(title="Vega School Scholarship for Bright Students", officialUrl=page)
    assert len(merged((pair[0], "official"), (reworded, "aggregator"))) == 1


def test_press_source_is_not_ranked_as_official():
    assert normalize_record(raw(sourceKind="press"), "official")["meta"]["sourceType"] == "aggregator"


def test_merge_command_writes_file(tmp_path, capsys):
    source = tmp_path / "gov.json"
    source.write_text(json.dumps({"records": [raw(), raw()]}), encoding="utf-8")
    out = tmp_path / "out.json"
    main(["mergeData", "--official", str(source), "--out", str(out)])
    assert len(json.loads(out.read_text(encoding="utf-8"))) == 1
    assert "2 bản ghi vào, 1 học bổng" in capsys.readouterr().out
