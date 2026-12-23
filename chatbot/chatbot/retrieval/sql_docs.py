"""Một dòng học bổng trong Postgres thành tài liệu cho prompt.

Văn bản dựng bằng key_info_text như chunk "Thông tin chính", để câu trả lời từ SQL và từ RAG đọc giống nhau.
"""

import re
from datetime import date

from chatbot.data.chunk import card_url
from chatbot.data.key_info import key_info_text
from chatbot.llm.source_guard import without_fake_facts
from chatbot.retrieval.deadlines import facts_of
from chatbot.retrieval.name_text import plain
from chatbot.retrieval.regions import VAGUE_PLACES
from chatbot.retrieval.sql_queries import KEY_COLUMNS, TEXT_COLUMNS
from chatbot.schemas.chat import Doc
from chatbot.schemas.data import ScholarshipRow

TEXT_LABELS = {
    "summary": "Tóm tắt",
    "eligibility": "Điều kiện",
    "requirements": "Hồ sơ",
    "benefits": "Quyền lợi",
}
# Độ dài mỗi cột chữ: hỏi đích danh một, hai học bổng thì đủ chỗ đưa gần trọn, danh sách thì chỉ cần phần đầu
LONG_CHARS, NAMED_CHARS, LISTED_CHARS = 1500, 600, 300
MAX_LONG_RECORDS = 2
# Điều hay được hỏi: bản ghi không nhắc tới ở đâu thì ghi rõ, không thì model đọc sự im lặng là "không cần"
ASKED_FACTS = {
    "IELTS tối thiểu": re.compile(r"\bielts\b"),
    "GPA tối thiểu": re.compile(r"\b(gpa|diem trung binh)\b"),
    "Giá trị": re.compile(r"^(gia tri|pham vi tai tro|quyen loi): |\b(stipend|hoc phi|tuition)\b", re.M),
}
FACT_ONLY = ("deadlines", "deadline_checked_at")
EXPIRED_LABEL = "Hạn nộp: ĐÃ HẾT HẠN, không còn nhận hồ sơ. Hạn cũ là "


def _row(record: dict) -> ScholarshipRow:
    deadline = record["deadline"]
    return ScholarshipRow.model_validate(
        {
            **{key: record[key] for key in KEY_COLUMNS if key not in FACT_ONLY},
            "id": str(record["id"]),
            "deadline": deadline.date().isoformat() if deadline else None,
            "updated_at": record["updated_at"].isoformat(),
        }
    )


def _shorten(text: str, limit: int) -> str:
    return text if len(text) <= limit else f"{text[:limit].rsplit(' ', 1)[0]}…"


def to_doc(record: dict, today: date) -> Doc:
    row = _row(record)
    parts = [key_info_text(row, row.title)]
    if record.get("expired"):
        # Ghi ngay trên dòng hạn nộp: để ở dòng riêng thì model chỉ đọc ngày rồi bỏ sót trạng thái
        parts = [parts[0].replace("Hạn nộp: ", EXPIRED_LABEL)]
    if not record.get("brief"):
        chars = record.get("chars", LISTED_CHARS)
        parts += [VAGUE_PLACES[row.country]] if row.country in VAGUE_PLACES else []
        # Chữ cào từ web không được có dòng giống dòng dữ kiện ở trên: prompt dặn tin các dòng đó hơn
        texts = {column: without_fake_facts(record[column]) for column in TEXT_COLUMNS if record.get(column)}
        parts += [f"{TEXT_LABELS[name]}: {_shorten(text, chars)}" for name, text in texts.items() if text]
    if record.get("named"):
        said = plain("\n".join(parts))
        missing = [name for name, about in ASKED_FACTS.items() if not about.search(said)]
        parts += [f"{name}: chưa có thông tin" for name in missing]
    return Doc(
        id=f"sql:{row.id}",
        title=row.title,
        url=card_url(row),
        updatedAt=row.updated_at,
        kind="scholarship",
        text="\n".join(parts),
        scholarshipId=row.id,
        facts=facts_of(record, today),
        totals=record.get("totals"),
        stated=record.get("stated", True),
        named=bool(record.get("named")),
    )
