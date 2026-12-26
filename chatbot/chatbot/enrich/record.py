"""Khuôn dữ liệu làm giàu (v2) cho một học bổng. Trường không có bằng chứng thì để trống, không suy đoán."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Degree = Literal["Bachelor", "Master", "PhD", "Postdoc", "NonDegree"]
DeadlineStatus = Literal["announced", "notAnnounced", "varies"]
ReviewStatus = Literal["pending", "approved", "rejected"]
MAX_QUOTE = 300
# Tên trường phải có bằng chứng khi có giá trị
EVIDENCED = (
    "degrees", "deadlines", "deadlineStatus", "eligibility", "requirements", "benefits", "eligibleForVietnam",
    "minIelts", "minGpa", "amounts", "fields", "cycle",
)  # fmt: skip


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Deadline(Strict):
    kind: Literal["application", "admission", "other"]
    date: date
    appliesTo: str = ""


class Score(Strict):
    """Mức tối thiểu; `appliesTo` ghi điều kiện áp dụng (vd "học bổng 100%", "chương trình tiếng Anh")."""

    value: float
    scale: float | None = None
    appliesTo: str = ""


class Amount(Strict):
    value: float
    unit: str = Field(description="Mã tiền tệ ISO (GBP, AUD…) hoặc %")
    appliesTo: str = ""


class Evidence(Strict):
    url: str
    quote: str = Field(max_length=MAX_QUOTE)


class Extracted(Strict):
    """Phần model điền."""

    degrees: list[Degree] = []
    deadlines: list[Deadline] = []
    deadlineStatus: DeadlineStatus | None = None
    # Ba danh sách dưới viết lại bằng tiếng Việt, không chép câu của trang
    eligibility: list[str] = []
    requirements: list[str] = []
    benefits: list[str] = []
    eligibleForVietnam: bool | None = None
    minIelts: list[Score] = []
    minGpa: list[Score] = []
    amounts: list[Amount] = []
    fields: list[str] = []
    cycle: str | None = None
    # Link nộp đơn; trang chỉ giới thiệu học bổng thì ghi ở officialUrl
    applicationUrl: str | None = None
    officialUrl: str | None = None
    evidence: dict[str, list[Evidence]] = {}


class Record(Extracted):
    """Phần code điền thêm. `closed` tính từ hạn nộp, không hỏi model."""

    scholarshipId: str
    title: str
    sources: list[dict] = []
    issues: list[str] = []
    reviewStatus: ReviewStatus = "pending"


def is_closed(record: Extracted, today: date) -> bool:
    """Mọi hạn nộp đơn đã công bố đều đã qua. Hạn chưa công bố hoặc tùy nơi thì chưa kết luận được."""
    dates = [item.date for item in record.deadlines if item.kind == "application"]
    return record.deadlineStatus == "announced" and bool(dates) and max(dates) < today
