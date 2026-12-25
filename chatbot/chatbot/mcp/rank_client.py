"""Gọi `/v1/rank` của ai/ (docs/rankContract.md). Chỗ duy nhất MCP server biết dịch vụ này.

Mọi trục trặc đều thành `RankUnavailable`: nơi gọi xếp theo hạn nộp, người dùng vẫn có danh sách.
"""

import hashlib
from typing import Annotated, Literal, NamedTuple

import anyio
import httpx
from pydantic import BaseModel, Field, ValidationError

from chatbot.mcp.eligibility import ANY_DEGREE, certificate_key, positive_or_none
from chatbot.mcp.limits import RANK_SECONDS
from chatbot.mcp.web_text import label, prose

BATCH = 200
MAX_TEXT_CHARS = 2000
MAX_LABEL_CHARS = 200
SEPARATOR = " · "
# Phần thời gian chừa lại để dựng câu trả lời theo hạn trước khi lượt gọi chạm trần
SPARE_SECONDS = 1


class RankUnavailable(Exception):
    """`str()` là mã ngắn để ghi log, không có nội dung request."""


class Reason(BaseModel):
    kind: Literal["field", "experience", "requirement"]
    text: Annotated[str, Field(max_length=500)]


class Result(BaseModel):
    id: str
    score: Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]
    reasons: Annotated[list[Reason], Field(max_length=3)] = []


class Skipped(BaseModel):
    id: str


class Answer(BaseModel):
    version: Literal["1"]
    model: Annotated[str, Field(min_length=1, max_length=64)]
    results: list[Result]
    skipped: list[Skipped] = []


class Ranking(NamedTuple):
    model: str
    # Mục không có chữ để chấm thì không có ở đây
    results: dict[str, Result]


def to_rank_profile(field: str, profile: dict) -> dict:
    """`profile`: tên cột như bảng profiles, GPA đã về thang 4. Chỉ gửi điều dùng để chấm."""
    degree = profile["target_degree"]
    known = ((certificate_key(item["type"]), item["score"]) for item in profile["certificates"])
    return {
        "target": {"field": field.lower(), "degree": degree.lower() if degree else None},
        "gpa4": profile["gpa"],
        "certificates": [{"type": key, "score": score} for key, score in known if key],
    }


def to_rank_item(record: dict, degrees: list[str]) -> dict:
    # Chữ cào từ web: bỏ câu ra lệnh, liên hệ và dòng giả dữ kiện như khi hiện cho người dùng
    title = label(record["title"], MAX_LABEL_CHARS) or ""
    summary = prose(record["summary"] or "", set())
    parts = (title, summary, label(record["field_of_study"], MAX_LABEL_CHARS))
    text = SEPARATOR.join(part for part in parts if part)[:MAX_TEXT_CHARS]
    requirements = {
        "minGpa4": positive_or_none(record["min_gpa"]),
        "minIelts": positive_or_none(record["min_ielts"]),
        "degrees": [degree.lower() for degree in degrees if degree != ANY_DEGREE],
    }
    return {
        "id": record["id"],
        "contentHash": hashlib.sha256(text.encode()).hexdigest(),
        "title": title,
        "text": text,
        "requirements": {name: value for name, value in requirements.items() if value},
    }


class RankClient:
    def __init__(self, url: str, key: str) -> None:
        self._url, self._key = f"{url.rstrip('/')}/v1/rank", key

    async def rank(self, profile: dict, items: list[dict]) -> Ranking:
        """Chấm hết `items`, chia lô gửi song song. Một lô hỏng thì bỏ hết: điểm thiếu làm sai thứ tự."""
        if not self._key:
            raise RankUnavailable("noKey")
        batches = [items[start : start + BATCH] for start in range(0, len(items), BATCH)]
        answers: list[Answer | None] = [None] * len(batches)
        failures: list[str] = []

        # trust_env=False: biến proxy của máy không được đưa hồ sơ ra ngoài loopback
        async with httpx.AsyncClient(trust_env=False, timeout=None) as client:

            async def send(index: int) -> None:
                try:
                    answers[index] = await self._send(client, profile, batches[index])
                except RankUnavailable as error:
                    failures.append(str(error))
                    group.cancel_scope.cancel()

            with anyio.move_on_after(self._seconds()) as limit:
                async with anyio.create_task_group() as group:
                    for index in range(len(batches)):
                        group.start_soon(send, index)

        if failures or limit.cancelled_caught:
            raise RankUnavailable(failures[0] if failures else "timeout")
        if len({answer.model for answer in answers}) != 1:
            raise RankUnavailable("mixedModels")
        return Ranking(answers[0].model, {each.id: each for answer in answers for each in answer.results})

    @staticmethod
    def _seconds() -> float:
        # Đọc Postgres chậm thì phần còn lại của lượt gọi có thể ít hơn trần của /v1/rank
        left = anyio.current_effective_deadline() - anyio.current_time() - SPARE_SECONDS
        return max(0.0, min(RANK_SECONDS, left))

    async def _send(self, client: httpx.AsyncClient, profile: dict, items: list[dict]) -> Answer:
        body = {"profile": profile, "items": items, "options": {"limit": len(items), "explain": True}}
        try:
            response = await client.post(self._url, json=body, headers={"x-internal-key": self._key})
            if response.status_code != httpx.codes.OK:
                raise RankUnavailable(f"http{response.status_code}")
            answer = Answer.model_validate_json(response.content)
        except httpx.HTTPError as error:
            raise RankUnavailable(type(error).__name__) from None
        except ValidationError:
            raise RankUnavailable("badAnswer") from None

        returned = [each.id for each in (*answer.results, *answer.skipped)]
        if sorted(returned) != sorted(item["id"] for item in items):
            raise RankUnavailable("wrongIds")
        return answer
