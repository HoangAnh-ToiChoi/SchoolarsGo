import importlib.util
from datetime import date
from pathlib import Path

from chatbot.schemas.data import ScholarshipRow

spec = importlib.util.spec_from_file_location("exportFacts", Path("eval/exportFacts.py"))
export = importlib.util.module_from_spec(spec)
spec.loader.exec_module(export)
TODAY = date(2026, 12, 23)


def test_state_and_newness_without_text_from_the_source_page(sample_rows):
    row = sample_rows[0].model_copy(
        update={"summary": "ĐOẠN MÔ TẢ", "eligibility": "ĐOẠN MÔ TẢ", "is_active": True}
    )
    days = {"2027-01-15": "open", "2026-12-23": "open", "2026-12-22": "closed", None: "noDeadline"}
    for day, state in days.items():
        fact = export.fact_of(ScholarshipRow(**{**row.model_dump(), "deadline": day}), {row.id}, TODAY)
        assert (fact["state"], fact["deadline"], fact["isNew"]) == (state, day, False)
        assert "ĐOẠN MÔ TẢ" not in str(fact)
    assert export.fact_of(row, set(), TODAY)["isNew"]


def test_exports_every_milestone_with_the_school_deadline(sample_rows):
    school = {"date": "2027-01-15", "appliesTo": "thạc sĩ", "kind": "admission", "note": ""}
    rough = {"date": None, "appliesTo": "", "kind": "admission", "note": "khoảng tháng 11–12/2026"}
    row = ScholarshipRow(**{**sample_rows[0].model_dump(), "deadlines": [school, rough]})
    assert export.fact_of(row, set(), TODAY)["deadlines"] == [school, rough]
    assert export.fact_of(sample_rows[0], set(), TODAY)["deadlines"] is None


def test_handbook_has_titles_only(tmp_path):
    (tmp_path / "visa.md").write_text("# Visa\n\nNội dung.\n\n## Hồ sơ\n\nChi tiết.\n", encoding="utf-8")
    assert export.handbook_titles(tmp_path) == [{"id": "visa", "title": "Visa", "sections": ["Hồ sơ"]}]
