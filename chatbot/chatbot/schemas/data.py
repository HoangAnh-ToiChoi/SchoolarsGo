from typing import Literal

from pydantic import Field

from chatbot.schemas.base import ContractModel
from chatbot.schemas.chat import DocKind

# Học bổng cho nhiều bậc ghi "Bachelor, Master" trong một cột
DEGREE_SEPARATOR = ", "


class DeadlineEntry(ContractModel):
    """Một mốc hạn. `admission`: hạn nộp đơn vào trường. Chưa rõ ngày thì `date` trống, `note` ghi chữ."""

    date: str | None = None
    appliesTo: str = ""
    kind: Literal["scholarship", "admission"] = "scholarship"
    note: str = ""


class ScholarshipRow(ContractModel):
    """Một dòng JSONL của backend/scripts/exportScholarships.js (cùng định dạng route nội bộ Phần 2)."""

    id: str
    slug: str | None = None
    title: str
    provider: str | None = None
    country: str | None = None
    university: str | None = None
    degree: str | None = None
    field_of_study: str | None = None
    currency: str | None = None
    coverage: str | None = None
    intake: str | None = None
    language: str | None = None
    summary: str | None = None
    eligibility: str | None = None
    requirements: str | None = None
    benefits: str | None = None
    application_url: str | None = None
    source_url: str | None = None
    amount: float | None = None
    min_gpa: float | None = None
    min_ielts: float | None = None
    deadline: str | None = None
    is_active: bool = True
    admin_locked_at: str | None = None
    updated_at: str
    # Chỉ có ở bản dữ liệu đã làm giàu. key_info: đoạn "Thông tin chính" dựng sẵn, đủ mọi hạn kèm phạm vi;
    # public_url: link thẻ nguồn của học bổng chưa có trang trong app
    key_info: str | None = None
    public_url: str | None = None
    deadlines: list[DeadlineEntry] | None = None
    deadline_checked_at: str | None = None


class Chunk(ContractModel):
    chunkId: str
    kind: DocKind
    # Văn bản đem encode: mở đầu bằng breadcrumb "Tên › Khối"
    text: str
    title: str
    url: str
    scholarshipId: str | None = None
    slug: str | None = None
    country: str | None = None
    degree: str | None = None
    deadline: str | None = None
    sourceUrl: str | None = None
    updatedAt: str | None = None
    cleanVersion: int = Field(ge=1)
