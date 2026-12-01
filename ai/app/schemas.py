from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MAX_ITEMS = 200
MAX_TEXT_CHARS = 2000
MAX_PROFILE_TEXT_CHARS = 1000
MAX_KEY_CHARS = 64

ReasonKind = Literal["field", "requirement", "experience"]
SkipCode = Literal["NO_TEXT", "TOO_LONG"]


class ContractModel(BaseModel):
    # Bên nhận bỏ qua trường lạ: thêm trường mới vào hợp đồng không làm vỡ bản cũ
    model_config = ConfigDict(extra="ignore")


class Stage(ContractModel):
    degree: str | None = None
    field: str | None = None


class Target(Stage):
    country: str | None = None
    intake: str | None = None


class Certificate(ContractModel):
    type: str
    score: float


class Profile(ContractModel):
    current: Stage = Field(default_factory=Stage)
    target: Target = Field(default_factory=Target)
    gpa4: float | None = Field(default=None, ge=0, le=4)
    nationality: str | None = None
    birthYear: int | None = None
    certificates: list[Certificate] = Field(default_factory=list)
    experience: str | None = Field(default=None, max_length=MAX_PROFILE_TEXT_CHARS)
    bio: str | None = Field(default=None, max_length=MAX_PROFILE_TEXT_CHARS)


class Requirements(ContractModel):
    minGpa4: float | None = None
    minIelts: float | None = None
    degrees: list[str] = Field(default_factory=list)


class SimilarItem(ContractModel):
    id: str = Field(min_length=1, max_length=MAX_KEY_CHARS)
    contentHash: str = Field(min_length=1, max_length=MAX_KEY_CHARS)
    title: str
    # Không đặt max_length: text quá dài trả về skipped TOO_LONG, không làm hỏng cả request
    text: str


class Item(SimilarItem):
    requirements: Requirements = Field(default_factory=Requirements)


class RankOptions(ContractModel):
    limit: int = Field(default=20, ge=1, le=MAX_ITEMS)
    explain: bool = True


class RankRequest(ContractModel):
    profile: Profile
    items: list[Item]
    options: RankOptions = Field(default_factory=RankOptions)


class Reason(ContractModel):
    kind: ReasonKind
    text: str


class RankResult(ContractModel):
    id: str
    score: float = Field(ge=0, le=1)
    reasons: list[Reason] | None = None


class Skipped(ContractModel):
    id: str
    code: SkipCode


class RankResponse(ContractModel):
    version: Literal["1"] = "1"
    model: str
    results: list[RankResult]
    skipped: list[Skipped] = Field(default_factory=list)


class SimilarOptions(ContractModel):
    limit: int = Field(default=6, ge=1, le=MAX_ITEMS)


class SimilarRequest(ContractModel):
    item: SimilarItem
    candidates: list[SimilarItem]
    options: SimilarOptions = Field(default_factory=SimilarOptions)


class SimilarResult(ContractModel):
    id: str
    score: float = Field(ge=0, le=1)


class SimilarResponse(ContractModel):
    version: Literal["1"] = "1"
    model: str
    results: list[SimilarResult]


class HealthResponse(ContractModel):
    ok: bool
    model: str
    ready: bool
