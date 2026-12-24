"""Bản mock của các bước: không gọi Ollama, Qdrant, mạng ngoài.

Dùng cho CI và cho FE / Express làm song song.
"""

import re
import unicodedata

from chatbot.graph.deps import Deps
from chatbot.llm.answer import make_complete
from chatbot.llm.mock import MockChat
from chatbot.retrieval.rerank import KeepOrderReranker
from chatbot.schemas.chat import ChatRequest, DeadlineEntry, Doc, Intent, ScholarshipFacts, Understanding

MOCK_MODEL = "mock"
GREETING = re.compile(r"^(xin chào|chào|hello|hi|alo)\b")
DOMAIN_WORDS = (
    "học bổng", "scholarship", "du học", "ielts", "toefl", "gpa", "visa", "hồ sơ", "bài luận", "essay",
    "thư giới thiệu", "hạn", "deadline", "trường", "ngành", "chevening",
)  # fmt: skip
SQL_WORDS = ("hạn", "deadline", "bao nhiêu", "gpa", "ielts", "số tiền", "mấy")
RAG_WORDS = (
    "điều kiện", "giấy tờ", "quyền lợi", "thế nào", "kinh nghiệm", "visa", "bài luận", "so sánh", "là gì",
)  # fmt: skip

CHEVENING_ID = "9b1f0c2e-2027-4c4c-8a8a-00000000c027"
CHEVENING_FACTS = ScholarshipFacts(
    state="open",
    deadlines=[DeadlineEntry(date="2027-11-05", kind="scholarship", appliesTo="", note="")],
    checkedAt="2026-12-01",
    officialUrl="https://www.chevening.org/",
)
CHEVENING = Doc(
    id="scholarship:chevening-2027",
    title="Học bổng Chevening 2027",
    url="/scholarships/chevening-2027",
    updatedAt="2026-12-01",
    kind="scholarship",
    text="Học bổng Chevening 2027 › Hạn nộp: 2027-11-05. IELTS tối thiểu 6.5.",
    scholarshipId=CHEVENING_ID,
    facts=CHEVENING_FACTS,
)
CHEVENING_ELIGIBILITY = Doc(
    id="scholarship:chevening-2027#eligibility",
    title="Học bổng Chevening 2027",
    url="/scholarships/chevening-2027",
    updatedAt="2026-12-01",
    kind="scholarship",
    text="Học bổng Chevening 2027 › Điều kiện: có bằng cử nhân, 2 năm kinh nghiệm làm việc.",
    scholarshipId=CHEVENING_ID,
    facts=CHEVENING_FACTS,
)
IELTS_HANDBOOK = Doc(
    id="handbook:ielts#chuan-bi",
    title="Cẩm nang IELTS › Chuẩn bị",
    url="https://example.org/handbook/ielts",
    kind="handbook",
    text="Cẩm nang IELTS › Chuẩn bị: nên thi trước hạn nộp ít nhất 2 tháng.",
)


def _normalize(text: str) -> str:
    return unicodedata.normalize("NFC", text).lower().strip()


def classify(message: str) -> Intent:
    text = _normalize(message)
    if GREETING.match(text) and len(text.split()) <= 4:
        return "greeting"
    if not any(word in text for word in DOMAIN_WORDS):
        return "outOfScope"
    wants_sql = any(word in text for word in SQL_WORDS)
    wants_rag = any(word in text for word in RAG_WORDS)
    if wants_sql and wants_rag:
        return "hybrid"
    return "sql" if wants_sql else "rag"


async def understand(request: ChatRequest) -> Understanding:
    filters = {"scholarshipId": request.scholarshipId} if request.scholarshipId else {}
    return Understanding(
        rewrittenVi=request.message,
        queryEn=request.message,
        intent=classify(request.message),
        filters=filters,
    )


async def search_sql(understanding: Understanding) -> list[Doc]:
    # Giống bản live: câu rag chỉ tra SQL để biết học bổng được hỏi đã hết hạn chưa
    return [] if understanding.intent == "rag" else [CHEVENING]


async def search_rag(request: ChatRequest, understanding: Understanding) -> list[Doc]:
    return [CHEVENING_ELIGIBILITY, IELTS_HANDBOOK]


_RERANKER = KeepOrderReranker()


async def rerank(understanding: Understanding, docs: list[Doc]) -> list[Doc]:
    return await _RERANKER.rerank(understanding.rewrittenVi, docs)


MOCK_DEPS = Deps(
    model=MOCK_MODEL,
    understand=understand,
    search_sql=search_sql,
    search_rag=search_rag,
    rerank=rerank,
    complete=make_complete(MockChat()),
)
