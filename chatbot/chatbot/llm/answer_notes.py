"""Câu do code viết thêm ở cuối câu trả lời: những ý model hay quên hoặc đếm sai."""

import re
from collections import Counter
from datetime import date

from chatbot.data.deadline_scope import only_europeans
from chatbot.llm.answer_fixes import CITED, is_item
from chatbot.llm.contacts import ADDRESS
from chatbot.llm.day_check import days_in
from chatbot.retrieval.deadlines import KIND_NAMES, short
from chatbot.retrieval.name_text import plain
from chatbot.schemas.chat import DeadlineEntry, NumberedDoc

# Từ ba học bổng trở lên mới là câu trả lời dạng danh sách
MIN_LISTED = 3
# So trên chữ bỏ dấu, nên phải né "Hàn Quốc", "ở Hàn"; "muộn" thì lẫn với "muốn" nên không dùng
ASKS_DAY = re.compile(
    r"(?<!\bo )\bhan\b(?! quoc)|\b(?:deadline|closing|due|when|khi nao|bao gio|luc nao|bay gio|bao lau|ngay"
    r"|kip|som|nop tre|dong don|mo don|con (?:nop|nhan|mo))\b"
)
# Câu trả lời thừa nhận dữ liệu còn thiếu điều được hỏi
LACKING = re.compile(
    r"\b(?:chua|khong) (?:(?:thay|tim thay) )?(?:co |ghi |neu |ro |de cap )*"
    r"(?:thong tin|du lieu|ghi|neu|ro|cong bo|de cap|xac nhan)\b"
)
MAX_LINKS = 2


def rest_note(answer: str, docs: list[NumberedDoc]) -> str:
    """Danh sách mới kể một phần số học bổng khớp thì nói ra và gợi ý cách lọc tiếp."""
    matched = {doc.n: doc.totals for doc in docs if doc.totals and doc.facts}
    items = "\n".join(line for line in answer.split("\n") if is_item(line))
    listed = [n for n in Counter(map(int, CITED.findall(items))) if n in matched]
    if len(listed) < MIN_LISTED or matched[listed[0]].found <= len(listed):
        return ""
    return (
        f"Trên đây là {len(listed)} trong số {matched[listed[0]].found} học bổng đó. "
        "Bạn cho mình biết thêm nước, bậc học hoặc ngành để lọc tiếp nhé."
    )


def closed_note(answer: str, docs: list[NumberedDoc]) -> str:
    """Học bổng được hỏi đã hết hạn thì người đọc phải thấy ngày đóng, dù câu hỏi chỉ hỏi về quyền lợi."""
    closed = {doc.n: doc for doc in docs if doc.named and doc.facts and doc.facts.state == "closed"}
    lines = []
    for n, doc in closed.items():
        entries = [e for e in doc.facts.deadlines if e.date and e.kind == "scholarship"]
        # Hạn dài hơn dành riêng cho người châu Âu không phải ngày đóng với người Việt
        ours = [entry for entry in entries if not only_europeans(entry.appliesTo)] or entries
        day = f"{date.fromisoformat(max(e.date for e in ours)):%d/%m/%Y}" if ours else ""
        if day and day not in answer and f"[{n}]" in answer:
            lines.append(f"{doc.title} đã hết hạn nộp kỳ này từ ngày {day} [{n}].")
    return "\n".join(lines)


def _coming(doc: NumberedDoc, today: date) -> list[DeadlineEntry]:
    return [
        entry
        for entry in doc.facts.deadlines
        if entry.date and entry.date >= today.isoformat() and not only_europeans(entry.appliesTo)
    ]


def deadline_note(question: str, answer: str, docs: list[NumberedDoc], today: date) -> str:
    """Hỏi về hạn thì phải thấy đủ mốc sắp tới: sót hạn nộp đơn vào trường là hỏng cả hồ sơ."""
    named = {doc.n: doc for doc in docs if doc.named and doc.facts and doc.facts.state != "closed"}
    if not ASKS_DAY.search(plain(question)):
        return ""

    lines = []
    for n, doc in named.items():
        coming = _coming(doc, today)
        left = [entry for entry in coming if not _told(entry, answer)]
        # Nhiều học bổng cùng được gọi tên thì chỉ bổ sung cho học bổng mà câu trả lời đã nói tới hạn
        if not left or f"[{n}]" not in answer or (len(named) > 1 and len(left) == len(coming)):
            continue
        name = "Học bổng này" if len(named) == 1 else doc.title
        lead = f"{name} còn mốc khác" if len(left) < len(coming) else "Các mốc cần nhớ"
        days = {kind: ", ".join(_shown(e) for e in left if e.kind == kind) for kind in KIND_NAMES}
        shown = "; ".join(f"{KIND_NAMES[kind]} {text}" for kind, text in days.items() if text)
        lines.append(f"{lead}: {shown} [{n}].")
    return "\n".join(lines)


def _told(entry: DeadlineEntry, answer: str) -> bool:
    day = date.fromisoformat(entry.date)
    # Viết gọn "15/01" cũng là đã nêu, dù days_in chỉ nhận dấu gạch chéo khi có năm
    return f"{day:%d/%m}" in answer or (day.day, day.month) in {(d.day, d.month) for d in days_in(answer)}


def _shown(entry: DeadlineEntry) -> str:
    scope = short(entry.appliesTo)
    return f"{date.fromisoformat(entry.date):%d/%m/%Y}" + (f" ({scope})" if scope else "")


def link_note(answer: str, docs: list[NumberedDoc]) -> str:
    """Dữ liệu thiếu điều được hỏi thì phải có chỗ cho người đọc tra tiếp."""
    if ADDRESS.search(answer) or not LACKING.search(plain(answer)):
        return ""
    urls = {doc.n: doc.facts.officialUrl for doc in docs if doc.named and doc.facts}
    links = {n: url for n, url in urls.items() if url and (len(urls) == 1 or f"[{n}]" in answer)}
    if not links or len(links) > MAX_LINKS:
        return ""
    return f"Bạn xem thêm ở trang chính thức: {', '.join(f'{url} [{n}]' for n, url in links.items())}."


def notes(question: str, answer: str, docs: list[NumberedDoc], today: date) -> str:
    found = (
        deadline_note(question, answer, docs, today),
        closed_note(answer, docs),
        link_note(answer, docs),
        rest_note(answer, docs),
    )
    return "".join(f"\n\n{note}" for note in found if note)
