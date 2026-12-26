"""Chunk "Thông tin chính" ghép từ cột có cấu trúc của học bổng.

Dữ liệu production chỉ có `summary` (21/12/2026): chunk này cho truy xuất thấy quốc gia, bậc, hạn, GPA,
IELTS, số tiền của mọi học bổng còn mở, kể cả học bổng không có chữ nào ở cột nội dung.
Câu hỏi về con số vẫn ưu tiên nhánh SQL.
"""

from datetime import date

from chatbot.data.open_filter import to_vn_date
from chatbot.schemas.data import ScholarshipRow

KEY_INFO_BLOCK = "keyInfo"
KEY_INFO_LABEL = "Thông tin chính"
DEGREES = {"Bachelor": "Cử nhân", "Master": "Thạc sĩ", "PhD": "Tiến sĩ", "Any": "Mọi bậc học"}
COVERAGES = {
    "Full": "Toàn phần",
    "Partial": "Bán phần",
    "Tuition": "Học phí",
    "Stipend": "Sinh hoạt phí",
    "Accommodation": "Chỗ ở",
}


# Cột provider của dữ liệu cào đôi khi chứa cả câu mô tả (23/89 học bổng mở ngày 21/12): dài hơn thì bỏ
MAX_PROVIDER_CHARS = 80


def _deadline(value: str | None) -> str:
    # Học bổng chưa rõ hạn vẫn được coi là còn mở (luật onlyOpen), nên phải nói rõ là chưa công bố
    if not value:
        return "chưa công bố"
    day: date = to_vn_date(value)
    return f"{day:%d/%m/%Y} (nhận hồ sơ tới hết ngày, giờ Việt Nam)"


def _number(value: float) -> str:
    return f"{value:,.2f}".rstrip("0").rstrip(".")


def _translated(value: str | None, names: dict[str, str]) -> str | None:
    if not value:
        return None
    return f"{names[value]} ({value})" if value in names else value


def key_info_text(row: ScholarshipRow, title: str) -> str:
    if row.key_info:
        return row.key_info
    amount = f"{_number(row.amount)} {row.currency or ''}".strip() if row.amount is not None else None
    fields = [
        ("Đơn vị cấp", row.provider if len(row.provider or "") <= MAX_PROVIDER_CHARS else None),
        ("Quốc gia", row.country),
        ("Trường", row.university),
        ("Bậc học", _translated(row.degree, DEGREES)),
        ("Ngành", row.field_of_study),
        ("Hạn nộp", _deadline(row.deadline)),
        ("Kỳ nhập học", row.intake),
        ("Ngôn ngữ giảng dạy", row.language),
        ("GPA tối thiểu", f"{_number(row.min_gpa)}/4.0" if row.min_gpa is not None else None),
        ("IELTS tối thiểu", _number(row.min_ielts) if row.min_ielts is not None else None),
        ("Giá trị", amount),
        ("Phạm vi tài trợ", _translated(row.coverage, COVERAGES)),
        ("Nguồn", row.source_url),
    ]
    lines = [f"Học bổng: {title}"] + [f"{label}: {value}" for label, value in fields if value]
    return "\n".join(lines)
