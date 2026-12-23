"""Sửa từng dòng câu trả lời bằng code: những lỗi nhỏ mà dặn trong prompt model vẫn hay quên."""

import re

from chatbot.llm.source_guard import ADDRESS
from chatbot.retrieval.name_match import phrase, read_title
from chatbot.schemas.chat import NumberedDoc

CITED = re.compile(r"\[(\d+)\]")
# Model viết "25 000" hoặc chép "25,000" của tài liệu tiếng Anh. Dấu cách hẹp đã được đổi ở clean_contacts
SPACED_NUMBER = re.compile(r"(?<![\d.,])(?<!\d )[1-9]\d{0,2}(?: \d{3})+(?![\d.,]?\d)")
COMMA_NUMBER = re.compile(r"(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?![\d.,]?\d)")
ACCENTED = re.compile(r"[ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]", re.IGNORECASE)
JSON_OBJECT = re.compile(r"\{\s*\"[^{}]*\}\s*")
OFFICIAL_PAGE = re.compile(r"\b(?:trang(?: web)?|website) chính thức\b", re.IGNORECASE)


def vietnamese_numbers(line: str) -> str:
    if not ACCENTED.search(line):
        return line
    line = SPACED_NUMBER.sub(lambda m: m[0].replace(" ", "."), line)
    return COMMA_NUMBER.sub(lambda m: m[0].replace(",", "."), line)


def cite_titles(line: str, docs: list[NumberedDoc]) -> str:
    """Bỏ [số] không có nguồn. Dòng kể đúng tên một học bổng mà quên ghi [số] thì thêm số của học bổng đó."""
    numbers = {str(doc.n) for doc in docs}
    line = re.sub(rf" ?{CITED.pattern}", lambda m: m[0] if m[1] in numbers else "", line)
    if CITED.search(line):
        return line
    text = phrase(line)
    numbers = {doc.n for doc in docs if doc.scholarshipId and read_title(doc.title).core in text}
    return f"{line.rstrip()} [{numbers.pop()}]" if len(numbers) == 1 else line


def official_link(line: str, docs: list[NumberedDoc]) -> str:
    """Bảo người đọc xem trang chính thức mà không kèm link thì chèn link lấy từ dữ liệu."""
    if ADDRESS.search(line):
        return line
    cited = {int(n) for n in CITED.findall(line)}
    links = {
        doc.facts.officialUrl
        for doc in docs
        if doc.facts and doc.facts.officialUrl and (doc.n in cited or (not cited and doc.named))
    }
    if len(links) != 1:
        return line
    return OFFICIAL_PAGE.sub(lambda m: f"{m[0]} ({links.pop()})", line, count=1)


def fix_line(line: str, docs: list[NumberedDoc]) -> str:
    line = vietnamese_numbers(JSON_OBJECT.sub("", line))
    return official_link(cite_titles(line, docs), docs)
