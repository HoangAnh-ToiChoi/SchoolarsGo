from datetime import date
from typing import Literal

from pydantic import Field

from chatbot.schemas.base import ContractModel

MAX_MESSAGE_CHARS = 2000
MAX_TURN_CHARS = 4000
# Express gửi 6 lượt gần nhất = tối đa 12 tin (người dùng + trợ lý)
MAX_HISTORY_MESSAGES = 12
MAX_ID_CHARS = 64
MAX_SOURCES_PER_TURN = 10

Intent = Literal["greeting", "outOfScope", "sql", "rag", "hybrid"]
DocKind = Literal["scholarship", "handbook", "programPage"]
# reopening: kỳ trước đã đóng, trang chính thức nói còn kỳ sau. unknown: chưa có hạn học bổng nào đã kiểm
DeadlineState = Literal["open", "closed", "reopening", "unknown"]


class SourceRef(ContractModel):
    # Nguồn trợ lý đã trích ở lượt trước (Express lưu từ sự kiện sources, gửi lại trong history)
    title: str = Field(max_length=MAX_TURN_CHARS)
    scholarshipId: str | None = Field(default=None, max_length=MAX_ID_CHARS)


class Turn(ContractModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=MAX_TURN_CHARS)
    # Tùy chọn: để câu nối tiếp ("cái đó", "học bổng đầu tiên") lọc đúng học bổng của lượt trước
    sources: list[SourceRef] = Field(default_factory=list, max_length=MAX_SOURCES_PER_TURN)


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
    # true khi người dùng đã tích ô đồng ý thứ hai (thiết kế mục 6): câu trượt được lưu sau khi che PII
    shareQuestion: bool = False


class HealthResponse(ContractModel):
    ok: bool
    queueLength: int
    model: str


class Filters(ContractModel):
    # Tham số cho hàm tra SQL cố định và lọc metadata Qdrant; LLM không tự viết SQL (thiết kế mục 3)
    scholarshipId: str | None = Field(default=None, max_length=MAX_ID_CHARS)
    country: str | None = None
    degree: str | None = None
    deadlineAfter: date | None = None
    deadlineBefore: date | None = None
    # Điểm của người dùng: tìm học bổng yêu cầu tối thiểu không quá mức này
    maxIelts: float | None = Field(default=None, ge=0, le=9)
    maxGpa: float | None = Field(default=None, ge=0, le=4)


class Understanding(ContractModel):
    # Kết quả một lần gọi LLM ở bước understand (thiết kế mục 3)
    rewrittenVi: str
    queryEn: str
    intent: Intent
    filters: Filters = Field(default_factory=Filters)
    # Các chữ viết hoa người dùng gõ ở lượt ngay trước (tên học bổng họ tự nêu). Code điền, không phải LLM:
    # nhánh SQL dùng khi câu viết lại không còn gọi tên học bổng nào
    previous: str = ""


class DeadlineEntry(ContractModel):
    """Một mốc hạn. `admission`: hạn nộp đơn vào trường. Chưa rõ ngày thì `date` trống, `note` ghi chữ."""

    date: str | None = None
    appliesTo: str = ""
    kind: Literal["scholarship", "admission"] = "scholarship"
    note: str = ""


class ScholarshipFacts(ContractModel):
    """Phần code tính từ Postgres theo ngày của lượt chat (retrieval/deadlines.py), không qua model."""

    state: DeadlineState
    deadlines: list[DeadlineEntry] = Field(default_factory=list)
    checkedAt: str | None = None
    officialUrl: str | None = None


class ListTotals(ContractModel):
    """Số học bổng khớp bộ lọc của câu tìm danh sách, kể cả phần không đưa vào ngữ cảnh."""

    open: int = 0
    # Trong số còn mở, bao nhiêu học bổng chưa rõ hạn nộp
    undated: int = 0
    closed: int = 0
    # Các điều kiện đã lọc, viết thành lời: "bậc thạc sĩ ở Đức". Câu trả lời nói ra để người đọc tự đối chiếu
    asked: str = ""
    # Mốc "hạn nộp từ ngày này trở đi" đã lọc (ngày ISO): dòng danh sách ghi hạn nằm sau mốc, không phải hạn
    # gần nhất. Để dạng chữ như DeadlineEntry.date: bước đo lưu tài liệu ra JSON bằng model_dump() thường
    after: str = ""
    # Học bổng còn mở mà không ghi điều được hỏi ("yêu cầu GPA"): kể riêng, không tính là khớp
    unstated: int = 0
    needs: str = ""
    # Hỏi hạn gần nhất: chỉ đếm học bổng còn hạn nộp, không nói là "khớp"
    soonest: bool = False
    # Câu đã viết lại đòi thêm điều phải đọc tài liệu: "thế còn Hàn Quốc?" sau câu hỏi về điều kiện
    asksMore: bool = False
    # Không có học bổng nào khớp: câu nói vì sao, và các học bổng đi kèm là gì
    missed: str = ""

    @property
    def found(self) -> int:
        return self.open + self.closed


class Doc(ContractModel):
    id: str
    title: str
    url: str
    updatedAt: str | None = None
    kind: DocKind
    text: str
    scholarshipId: str | None = None
    # None: cẩm nang, trang chương trình học, hoặc học bổng không còn dòng trong Postgres
    facts: ScholarshipFacts | None = None
    # Chỉ có ở kết quả của câu tìm danh sách. Mọi số bằng 0: không có học bổng nào khớp, đây là bản gần giống
    totals: ListTotals | None = None
    # Bản ghi có ghi điều được hỏi (điểm tối thiểu, toàn phần) hay không
    stated: bool = True
    # Học bổng được gọi đích danh trong câu hỏi: ngữ cảnh chỉ giữ học bổng này và cẩm nang
    named: bool = False


class NumberedDoc(Doc):
    n: int
