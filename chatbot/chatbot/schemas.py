from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MAX_MESSAGE_CHARS = 2000
MAX_TURN_CHARS = 4000
# Express gửi 6 lượt gần nhất = tối đa 12 tin (người dùng + trợ lý)
MAX_HISTORY_MESSAGES = 12
MAX_ID_CHARS = 64

Intent = Literal["greeting", "outOfScope", "sql", "rag", "hybrid"]


class ContractModel(BaseModel):
    # Bên nhận bỏ qua trường lạ: thêm trường mới vào hợp đồng không làm vỡ bản cũ
    model_config = ConfigDict(extra="ignore")


class Turn(ContractModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=MAX_TURN_CHARS)


class Certificate(ContractModel):
    type: str
    score: float | None = None


class Profile(ContractModel):
    # Đúng các cột profiles Express được gửi (thiết kế mục 4): không có tên, email, bio, experience
    gpa: float | None = Field(default=None, ge=0, le=4)
    gpa_scale: str | None = None
    certificates: list[Certificate] = Field(default_factory=list)
    english_level: str | None = None
    target_country: str | None = None
    target_major: str | None = None
    target_degree: str | None = None
    target_intake: str | None = None
    current_degree: str | None = None
    major: str | None = None
    nationality: str | None = None


class ChatRequest(ContractModel):
    conversationId: str | None = Field(default=None, max_length=MAX_ID_CHARS)
    scholarshipId: str | None = Field(default=None, max_length=MAX_ID_CHARS)
    message: str = Field(min_length=1, max_length=MAX_MESSAGE_CHARS)
    history: list[Turn] = Field(default_factory=list, max_length=MAX_HISTORY_MESSAGES)
    profile: Profile = Field(default_factory=Profile)


class Source(ContractModel):
    n: int
    title: str
    url: str
    updatedAt: str | None = None
    kind: Literal["scholarship", "handbook", "programPage"]


class HealthResponse(ContractModel):
    ok: bool
    queueLength: int
    model: str
