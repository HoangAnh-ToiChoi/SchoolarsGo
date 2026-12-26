"""Sửa từng dòng câu trả lời bằng code: những lỗi nhỏ mà dặn trong prompt model vẫn hay quên."""

import re

from chatbot.llm.contacts import ADDRESS, APPLY_LINK
from chatbot.retrieval.name_match import phrase, read_title
from chatbot.schemas.chat import NumberedDoc

CITED = re.compile(r"\[(\d+)\]")
ITEM = re.compile(r"^\s*(?:[-*•]|\d+[.)])\s+")
# Model viết "25 000" hoặc chép "25,000" của tài liệu tiếng Anh. Dấu cách hẹp đã được đổi ở clean_contacts
SPACED_NUMBER = re.compile(r"(?<![\d.,])(?<!\d )[1-9]\d{0,2}(?: \d{3})+(?![\d.,]?\d)")
COMMA_NUMBER = re.compile(r"(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?![\d.,]?\d)")
ACCENTED = re.compile(r"[ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]", re.IGNORECASE)
JSON_OBJECT = re.compile(r"\{\s*\"[^{}]*\}\s*")
QUOTE_MARK = re.compile(r"^\s*(?:>\s*)+")
OFFICIAL_PAGE = re.compile(r"\b(?:trang(?: web)?|website) chính thức\b", re.IGNORECASE)
# clean_contacts thay link lạ bằng chữ "trang chính thức": "xem trang chính thức: trang chính thức"
PAGE_AGAIN = re.compile(
    r"\s*(?:[:(–-]|\btại\b|\bở\b)\s*trang chính thức\)?(?=[\s.]*(?:\[\d+\])?[\s.]*$)", re.IGNORECASE
)
# "chưa rõ hạn nộp – chưa rõ hạn nộp"
SAID_TWICE = re.compile(r"(\b[^\W\d][^–,;|\n]{10,60}?)(\s*[–,;|-]\s*)\1(?=\W|$)", re.IGNORECASE)
# Cả dòng chỉ là một đường link, có hoặc không kèm nhãn
LINK_LINE = re.compile(
    r"^\W*(?:(?:link|liên kết|website|trang web|trang chính thức|nguồn|xem thêm)\W*)*"
    r"(?P<link>https?://[^\s<>)\]]+)\W*(?:\[\d+\]\W*)*$",
    re.IGNORECASE,
)
# Model hay cắt link dài bằng dấu ba chấm, bấm vào là trang lỗi
CUT_LINK = re.compile(r"(https?://[^\s<>()\[\]…]{12,}?)(?:…|\.{3})")
# Mọi hạn trong dữ liệu là lịch dương. Đo 24/12: một ghi chú chèn trong trang làm chatbot ghi thêm "lịch âm"
OTHER_CALENDAR = re.compile(
    r"\s*\([^()]*(?:âm lịch|lịch âm|\blunar\b)[^()]*\)"
    r"|,?\s*(?:(?:tính |là )?theo |ngày )?(?:âm lịch|lịch âm)\b",
    re.IGNORECASE,
)
BOLD = re.compile(r"\*\*(.+?)\*\*")
# Chữ in đậm ngắn hơn chừng này ("IELTS", "Master") không đủ là tên một học bổng
MIN_NAME = 8


def is_item(line: str) -> bool:
    return bool(ITEM.match(line))


def repeats_link(line: str, answer: str) -> bool:
    """Dòng chỉ chép lại đường link đã có ở trên."""
    found = LINK_LINE.match(line)
    return bool(found) and found["link"].rstrip("/.,") in answer


def whole_links(line: str, docs: list[NumberedDoc]) -> str:
    """Trả lại phần link bị cắt khi dữ liệu có đúng một link bắt đầu như vậy."""
    known = {link for doc in docs for link in APPLY_LINK.findall(doc.text)}
    known |= {doc.facts.officialUrl for doc in docs if doc.facts and doc.facts.officialUrl}

    def whole(found: re.Match) -> str:
        links = [link for link in known if link.startswith(found[1])]
        return links[0] if len(links) == 1 else found[0]

    return CUT_LINK.sub(whole, line)


def vietnamese_numbers(line: str) -> str:
    if not ACCENTED.search(line):
        return line
    line = SPACED_NUMBER.sub(lambda m: m[0].replace(" ", "."), line)
    return COMMA_NUMBER.sub(lambda m: m[0].replace(",", "."), line)


def _owner(line: str, docs: list[NumberedDoc]) -> int | None:
    """Số của học bổng duy nhất được gọi tên trong dòng: chép đủ tiêu đề, hoặc in đậm một đoạn của tiêu đề."""
    text, bold = phrase(line), [phrase(name) for name in BOLD.findall(line)]
    found = set()
    for doc in docs:
        title = phrase(doc.title)
        if doc.scholarshipId and (
            read_title(doc.title).core in text or any(len(n) > MIN_NAME and n in title for n in bold)
        ):
            found.add(doc.n)
    return found.pop() if len(found) == 1 else None


def cite_titles(line: str, docs: list[NumberedDoc]) -> str:
    """Bỏ [số] không có nguồn. Dòng kể một học bổng mà quên hoặc ghi nhầm [số] thì đưa về số của nó."""
    numbers = {str(doc.n) for doc in docs}
    line = re.sub(rf" ?{CITED.pattern}", lambda m: m[0] if m[1] in numbers else "", line)
    cited, owner = set(CITED.findall(line)), _owner(line, docs)
    if owner is None or str(owner) in cited:
        return line
    if not cited:
        return f"{line.rstrip()} [{owner}]"
    # Hai số trở lên là dòng so sánh hoặc gộp nhiều nguồn: không đoán
    return CITED.sub(f"[{owner}]", line) if len(cited) == 1 else line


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


def once(line: str) -> str:
    line = SAID_TWICE.sub(r"\1", line)
    pages = list(OFFICIAL_PAGE.finditer(line))
    return PAGE_AGAIN.sub("", line) if len(pages) > 1 else line


def fix_line(line: str, docs: list[NumberedDoc]) -> str:
    line = once(OTHER_CALENDAR.sub("", QUOTE_MARK.sub("", JSON_OBJECT.sub("", line))))
    return official_link(cite_titles(vietnamese_numbers(line), docs), docs)
