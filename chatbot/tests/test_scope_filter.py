import pytest

from chatbot.data.scope_filter import is_scholarship
from chatbot.data.sync_db import DELETE_SQL, UPSERT_SQL, sync_rows
from chatbot.schemas.data import ScholarshipRow


@pytest.mark.parametrize(
    ("title", "expected"),
    [
        ("Australia Student Visa Guide 2026: Requirements, Documents, Costs, and Application", False),
        ("New Visa Requirements for Africans to Study in Australia (2026/2027)", False),
        ("Free SOUTHMOD Training Course 2026 on Tax and Benefit Microsimulation", False),
        ("Harmony in Diversity Fund 2026: Empowering Community-Led Initiatives", False),
        ("Oxford Pershing Square Scholarship 2027 (Fully Funded)", True),
        ("Monash University Graduate Research Scholarships 2026-2027: Funding Opportunities", True),
        ("Breakthrough Energy Fellows 2027: Full-Time Climate Innovation Fellowship and Funding", True),
        ("Global Korea Scholarship FAQs 2026 | Your Complete GKS Guide", True),
    ],
)
def test_is_scholarship_by_title(sample_rows, title, expected):
    assert is_scholarship(sample_rows[0].model_copy(update={"title": title})) is expected


class FakeCursor:
    def __init__(self):
        self.calls = []

    def executemany(self, query, params_seq):
        self.calls.append((query, len(params_seq)))

    def execute(self, query, params):
        self.calls.append((query, params))


def test_sync_rows_skips_and_deletes_non_scholarships(sample_rows):
    guide: ScholarshipRow = sample_rows[1].model_copy(update={"title": "Australia Student Visa Guide 2026"})
    cursor = FakeCursor()
    assert sync_rows(cursor, [sample_rows[0], guide]) == 1
    assert cursor.calls[0] == (UPSERT_SQL, 1)
    assert cursor.calls[1] == (DELETE_SQL, ([guide.id],))


def test_prepare_reports_non_scholarships(sample_rows):
    from chatbot.data.open_filter import is_open
    from chatbot.data.prepare import prepare
    from tests.conftest import TODAY

    target = next(row for row in sample_rows if is_open(row, TODAY))
    rows = [
        row.model_copy(update={"title": "Free Training Course 2027"}) if row is target else row
        for row in sample_rows
    ]
    chunks, report = prepare(rows, None, TODAY)
    assert report.notScholarshipIds == [target.id] and target.id in report.remove_ids
    assert all(chunk.scholarshipId != target.id for chunk in chunks)
