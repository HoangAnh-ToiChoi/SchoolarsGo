"""Làm sạch văn bản trước khi chunk (thiết kế mục 5 "Làm sạch tài liệu"). Dùng chung cho laptop và Colab."""

import hashlib
import html
import re
import unicodedata

from pydantic import BaseModel

from chatbot.schemas.data import ScholarshipRow

# Đổi bất kỳ luật nào dưới đây thì tăng số này: chunk mang cleanVersion cũ phải encode lại
CLEAN_VERSION = 1

# Khối nội dung của học bổng theo thứ tự hiển thị, kèm nhãn dùng trong breadcrumb
SCHOLARSHIP_BLOCKS = (
    ("summary", "Tóm tắt"),
    ("eligibility", "Điều kiện"),
    ("requirements", "Hồ sơ yêu cầu"),
    ("benefits", "Quyền lợi"),
)
MIN_BLOCK_CHARS = 50
MIN_TOTAL_CHARS = 200
MIN_KEPT_RATIO = 0.2

# Văn bản ẩn là chỗ hay giấu prompt injection gián tiếp (thiết kế mục 6): bỏ cả thẻ lẫn nội dung
HTML_COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)
SCRIPT_STYLE = re.compile(r"<(script|style|noscript|template)\b[^>]*>.*?</\1\s*>", re.DOTALL | re.IGNORECASE)
HIDDEN_ELEMENT = re.compile(
    r"<(\w+)\b[^>]*?(?:display\s*:\s*none|visibility\s*:\s*hidden|\shidden(?=[\s=>/])|aria-hidden\s*=\s*[\"']?true)"
    r"[^>]*>.*?</\1\s*>",
    re.DOTALL | re.IGNORECASE,
)
BLOCK_BREAK = re.compile(r"<\s*(?:br|/p|/div|/h[1-6]|/tr|/ul|/ol)\b[^>]*>", re.IGNORECASE)
LIST_ITEM = re.compile(r"<\s*li\b[^>]*>", re.IGNORECASE)
ANY_TAG = re.compile(r"<[^>]+>")
INVISIBLE = re.compile(r"[​-‏⁠-⁤﻿­]")
CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f-\x9f]")
DECORATIVE_EMOJI = re.compile(r"[\U0001F000-\U0001FAFF☀-➿⬀-⯿️‍]")
SPACES = re.compile(r"[ \t  -  　]+")
# Dòng rác của trang tổng hợp: cả dòng chỉ là nút / liên kết điều hướng
JUNK_LINE = re.compile(
    r"^(?:apply now|apply here|click here(?: to apply)?|read more|related posts?|you may also like|"
    r"share(?: (?:on|this|via))?(?: \w+)?|tweet|subscribe|follow us(?: on \w+)?|xem thêm|đăng ký ngay|"
    r"nộp đơn ngay|bài viết liên quan|chia sẻ(?: lên \w+)?)[\s.:!]*$",
    re.IGNORECASE,
)
# Từ dòng này trở xuống là khối "bài liên quan" của trang tổng hợp: cắt bỏ cả phần sau
TRAILING_JUNK = re.compile(
    r"^(?:related posts?|you may also like|bài viết liên quan|có thể bạn quan tâm)[\s.:!]*$", re.IGNORECASE
)
SENTENCE_END = re.compile(r"[.:;!?…)\]]$")
LIST_MARK = re.compile(r"^(?:[-*•]|\d+[.)])\s")


class CleanedScholarship(BaseModel):
    row: ScholarshipRow
    title: str
    # Khóa khối → nội dung đã làm sạch; khối rỗng hoặc quá ngắn đã bị bỏ
    blocks: dict[str, str]
    needsReview: bool
    contentHash: str


def strip_html(text: str) -> str:
    text = HTML_COMMENT.sub("", text)
    text = SCRIPT_STYLE.sub("", text)
    # Thẻ ẩn lồng nhau: lặp tới khi không còn thẻ ẩn nào
    while (stripped := HIDDEN_ELEMENT.sub("", text)) != text:
        text = stripped
    text = BLOCK_BREAK.sub("\n", text)
    text = LIST_ITEM.sub("\n- ", text)
    text = ANY_TAG.sub("", text)
    return html.unescape(text)


def _merge_broken_lines(lines: list[str]) -> list[str]:
    # Dòng bị ngắt giữa câu (dòng sau mở đầu bằng chữ thường) thì nối lại; giữ danh sách và dòng trống
    merged: list[str] = []
    for line in lines:
        previous = merged[-1] if merged else ""
        if (
            previous
            and line
            and line[0].islower()
            and not SENTENCE_END.search(previous)
            and not LIST_MARK.match(line)
        ):
            merged[-1] = f"{previous} {line}"
        else:
            merged.append(line)
    return merged


def clean_text(text: str | None) -> str:
    if not text:
        return ""
    # NFC trước tiên: tiếng Việt có hai cách mã hóa dấu, lệch nhau thì sparse / BM25 trượt
    text = unicodedata.normalize("NFC", text)
    text = strip_html(text)
    text = unicodedata.normalize("NFC", text)
    text = INVISIBLE.sub("", text)
    text = CONTROL.sub("", text)
    text = DECORATIVE_EMOJI.sub("", text)
    lines = [SPACES.sub(" ", line).strip() for line in text.split("\n")]
    cut = next((i for i, line in enumerate(lines) if TRAILING_JUNK.match(line)), len(lines))
    lines = [line for line in lines[:cut] if not JUNK_LINE.match(line)]
    lines = _merge_broken_lines(lines)
    text = "\n".join(lines)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _paragraph_key(paragraph: str) -> str:
    return re.sub(r"\W+", " ", paragraph).strip().lower()


def text_hash(text: str) -> str:
    return hashlib.sha256(_paragraph_key(text).encode()).hexdigest()


def is_curated(row: ScholarshipRow) -> bool:
    """Học bổng từ nguồn mở rộng: chữ ngắn do mình viết lại, đã gộp trùng theo tên."""
    return row.public_url is not None


def clean_scholarship(row: ScholarshipRow) -> CleanedScholarship:
    blocks: dict[str, str] = {}
    seen_paragraphs: set[str] = set()
    original_chars = 0
    for key, _ in SCHOLARSHIP_BLOCKS:
        raw = getattr(row, key)
        original_chars += len(raw or "")
        # Bỏ đoạn đã có ở khối trước (nguồn cào hay chép tóm tắt sang cả mục điều kiện)
        paragraphs = []
        for paragraph in re.split(r"\n\s*\n", clean_text(raw)):
            paragraph_key = _paragraph_key(paragraph)
            if paragraph_key and paragraph_key not in seen_paragraphs:
                seen_paragraphs.add(paragraph_key)
                paragraphs.append(paragraph)
        cleaned = "\n\n".join(paragraphs)
        if len(cleaned) >= (1 if is_curated(row) else MIN_BLOCK_CHARS):
            blocks[key] = cleaned
    kept_chars = sum(len(text) for text in blocks.values())
    too_short = kept_chars < MIN_TOTAL_CHARS
    mostly_removed = original_chars > 0 and kept_chars < MIN_KEPT_RATIO * original_chars
    return CleanedScholarship(
        row=row,
        title=clean_text(row.title),
        blocks=blocks,
        needsReview=not is_curated(row) and (too_short or mostly_removed),
        contentHash=text_hash("\n".join(blocks.values())),
    )


def dedupe(items: list[CleanedScholarship]) -> tuple[list[CleanedScholarship], list[CleanedScholarship]]:
    """Cùng nội dung đăng lại ở nhiều trang: giữ bản cập nhật mới nhất, trả thêm danh sách bản bị bỏ."""
    kept: dict[str, CleanedScholarship] = {}
    dropped: list[CleanedScholarship] = []
    for item in sorted(items, key=lambda x: (x.row.updated_at, x.row.id), reverse=True):
        # Các học bổng cùng một quỹ hay ghi quyền lợi y hệt nhau: không coi là đăng lại
        key = item.row.id if is_curated(item.row) else item.contentHash
        if item.blocks and key in kept:
            dropped.append(item)
        else:
            kept[key] = item
    return list(kept.values()), dropped
