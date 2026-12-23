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
# Dòng do data/key_info.py dựng: "Kỳ nhập học: 2028/2030"
INTAKE = re.compile(r"^Kỳ nhập học: ((20\d\d)[\d/]*)$", re.MULTILINE)


def rest_note(answer: str, docs: list[NumberedDoc]) -> str:
    """Danh sách mới kể một phần số học bổng khớp thì nói ra và gợi ý cách lọc tiếp."""
    matched = {doc.n: doc for doc in docs if doc.totals and doc.facts and doc.stated}
    items = "\n".join(line for line in answer.split("\n") if is_item(line))
    listed = [n for n in Counter(map(int, CITED.findall(items))) if n in matched]
    if len(listed) < MIN_LISTED:
        return ""
    totals = matched[listed[0]].totals
    # Hỏi bản đã đóng thì chỉ kể bản đã đóng, trong khi số đếm có cả bản còn mở
    is_closed = all(matched[n].facts.state in ("closed", "reopening") for n in listed)
    total, kind = (totals.closed, "đã hết hạn") if is_closed else (totals.found, "đó")
    if total <= len(listed):
        return ""
    return (
        f"Mình mới kể {len(listed)} trong số {total} học bổng {kind}, còn {total - len(listed)} học bổng "
        "nữa. Bạn cho mình biết thêm nước, bậc học hoặc ngành để lọc tiếp nhé."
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


def _not_ours(doc: NumberedDoc, name: str, days: list[DeadlineEntry], answer: str) -> str:
    """Trang chính thức để hạn dài hơn cho người châu Âu ngay cạnh: không nói ra thì người đọc lấy nhầm."""
    left = [f"{date.fromisoformat(entry.date):%d/%m/%Y}" for entry in days if not _told(entry, answer)]
    if not left:
        return ""
    who = "chỉ dành cho ứng viên châu Âu, không áp dụng cho người Việt"
    return f"Hạn {', '.join(left)} của {name} {who} [{doc.n}]."


def _intake(doc: NumberedDoc, answer: str, today: date) -> str:
    """Hạn của một kỳ còn xa: người hỏi "nộp bây giờ hay chờ kỳ sau" cần biết là kỳ nào."""
    found = INTAKE.search(doc.text)
    if not found or int(found[2]) <= today.year + 1 or found[2] in answer:
        return ""
    return f"Đợt này dành cho kỳ nhập học {found[1]} [{doc.n}]."


def _missing(doc: NumberedDoc, name: str, coming: list[DeadlineEntry], answer: str) -> str:
    left = [entry for entry in coming if not _told(entry, answer)]
    if not left:
        return ""
    lead = f"{name[0].upper()}{name[1:]} còn mốc khác" if len(left) < len(coming) else "Các mốc cần nhớ"
    days = {kind: ", ".join(_shown(e) for e in left if e.kind == kind) for kind in KIND_NAMES}
    shown = "; ".join(f"{KIND_NAMES[kind]} {text}" for kind, text in days.items() if text)
    return f"{lead}: {shown} [{doc.n}]."


def deadline_note(question: str, answer: str, docs: list[NumberedDoc], today: date) -> str:
    """Hỏi về hạn thì phải thấy đủ mốc sắp tới: sót hạn nộp đơn vào trường là hỏng cả hồ sơ."""
    named = {doc.n: doc for doc in docs if doc.named and doc.facts and doc.facts.state != "closed"}
    if not ASKS_DAY.search(plain(question)):
        return ""

    lines = []
    for n, doc in named.items():
        days = [e for e in doc.facts.deadlines if e.date and e.date >= today.isoformat()]
        coming = [entry for entry in days if not only_europeans(entry.appliesTo)]
        # Nhiều học bổng cùng được gọi tên thì chỉ bổ sung cho học bổng mà câu trả lời đã nói tới hạn
        is_told = any(_told(entry, answer) for entry in coming)
        if f"[{n}]" not in answer or (len(named) > 1 and not is_told):
            continue
        name = "học bổng này" if len(named) == 1 else doc.title
        others = [entry for entry in days if entry not in coming]
        lines += [_missing(doc, name, coming, answer), _not_ours(doc, name, others, answer)]
        lines += [_intake(doc, answer, today) if coming else ""]
    return "\n".join(line for line in lines if line)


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
