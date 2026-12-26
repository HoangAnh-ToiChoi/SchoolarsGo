from pathlib import Path

from chatbot.schemas.data import ScholarshipRow


def read_rows(path: Path) -> list[ScholarshipRow]:
    """Đọc JSONL của ScholarGo-api/scripts/exportScholarships.js (cùng định dạng route nội bộ Phần 2)."""
    lines = path.read_text(encoding="utf-8").splitlines()
    return [ScholarshipRow.model_validate_json(line) for line in lines if line.strip()]
