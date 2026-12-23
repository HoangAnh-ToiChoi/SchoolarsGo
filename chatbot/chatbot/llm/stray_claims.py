"""Bỏ câu trong chữ cào từ web nói hạn nộp, tình trạng nhận hồ sơ hay mức điểm khác với dữ liệu đã kiểm.

Bộ lọc ở source_guard.py nhận ra câu ra lệnh. Tin sai viết như câu thường ("nay nhận hồ sơ tới 30/06") và hạn
năm trước còn sót trên trang tổng hợp thì phải so với hạn đã kiểm mới biết là sai.
"""

import re
from datetime import date, timedelta
from itertools import pairwise

from chatbot.llm.day_check import Day, day_places, days_in, is_known, with_months
from chatbot.llm.source_guard import FAKE_FACT, SENTENCE, without_orders
from chatbot.llm.stray_scores import checked_scores, denies_score
from chatbot.retrieval.name_text import plain
from chatbot.schemas.chat import Doc, ScholarshipFacts

# Bỏ dấu thì "Hàn", "đồng", "động", "đông" lẫn với "hạn" và "đóng"
LOOKALIKE = re.compile(r"\b(?:hàn|đồng|động|đông)\b", re.IGNORECASE)
# Chữ gần ngày nhất cho biết ngày đó là gì. So trên chữ thường, bỏ dấu
TOPIC = re.compile(
    r"\b(?:(?P<closing>deadlines?|clos(?:e|es|ed|ing)|due|appl(?:y|ying|ied|ications?)|submi(?:t|ts|tted|ssions?)"
    r"|received|accept(?:s|ed|ing)?|window|portal|call|round|registration|register|nominations?"
    r"|exten(?:d|ded|sion)|prolonged|postponed"
    r"|(?<!gioi )(?<!thoi )han(?! che| muc| quoc)|nop|ho so|nhan don|dong|ung tuyen|dang k[yi]"
    r"|keo dai|lui|chot)"
    r"|(?P<other>starts?|starting|begins?|beginning|commenc\w+|results?|announce\w*|notif\w+|interviews?|born"
    r"|birth|aged?|years old|degrees?|graduat\w+|obtain(?:ed)?|complet\w+|tests?|scores?|ielts|toefl|semester"
    r"|term|class(?:es)?|stud(?:y|ies)|travel|arrival|arrive (?:in|at)|decisions?"
    r"|payment|fees?|orientation|visa|passport|contract|valid|published"
    r"|posted|updated|founded|established|effective|enrol\w*|employ\w*|as of"
    r"|bat dau|khai giang|nhap hoc|ket qua|phong van|cong bo|sinh(?! vien)|tuoi|tot nghiep|bang|diem"
    r"|chung chi|hoc ky|ky hoc|cho ky|hop dong|hieu luc|cap nhat|thanh lap|ban hanh|tinh (?:den|toi)|song"
    r"|lam viec)"
    r"|(?P<opening>open(?:s|ed|ing)?|mo(?: (?:don|cong|dang ky|ho so))?))\b"
)
UNTIL = re.compile(r"\b(?:until|till|through|to|by|before|den|toi|truoc|het)\b")
BEFORE = re.compile(r"\b(?:before|truoc)(?: ngay)?\W*$")
SINCE = re.compile(r"\b(?:from|since|after|tu|sau)(?: ngay)?\W*$")
# Giữa hai ngày có chữ này thì ngày trước là ngày mở đầu: "1 October 2026, 11:00 – 15 January 2027"
RANGE = re.compile(r"\b(?:to|until|till|through|den|toi)\b|[-–—]")
RANGE_GAP = 40
# "Deadline 15 January for the September 2027 intake", "(1 February for recommendation letters)"
ELSE = re.compile(
    r"^\W*(?:intake|entry|start|cohort|admission|semester|session|term|enrol"
    r"|(?:for|cho) (?:the )?(?:recommend|referen|letter|thu gioi thieu))"
)
NEAR = 60

_APPLY = r"(?:applications?|round|call|intake|window|portal|scholarships?|programmes?|programs?|awards?)"
STOPPED = re.compile(
    rf"\b{_APPLY}(?: \w+){{0,4}} (?:is|are|has|have|was|were)(?: \w+){{0,2}}"
    r" (?:closed|suspended|cancell?ed|discontinued|filled|paused|withdrawn)\b"
    r"|\b(?:no longer|not|stopped|ceased) (?:be )?(?:accept|tak)(?:ing|ed)? (?:\w+ )?(?:applic|submis)"
    r"|\b(?:da|tam|vua) (?:dong|ngung|dung|huy|khoa) (?:nhan )?(?:don|ho so|cong|dot|chuong trinh|hoc bong)\b"
    r"|\b(?:hoc bong|chuong trinh|dot|cong)(?: \w+){0,3} (?:da|tam|vua) (?:dong|ngung|huy|khoa|het han)\b"
    r"|\bkhong (?:con (?:tiep )?nhan(?: them)?|(?:tiep )?nhan them) (?:ho so|don)\b"
)
STILL_OPEN = re.compile(
    r"\b(?:now|still|currently|remains?) (?:\w+ )?(?:open|accepting)\b"
    rf"|\b{_APPLY} (?:is|are) (?:open|being accepted)\b"
    r"|\b(?:dang|van|con) (?:mo|nhan) (?:nhan )?(?:don|ho so|cong|dang ky)\b|\b(?:van|con) nop duoc\b"
)
ANY_TIME = re.compile(
    r"\b(?:no|without) (?:\w+ )?(?:deadline|closing date)\b|\b(?:khong co|khong gioi han) han (?:nop|chot)\b"
    r"|\b(?:appl\w+|submi\w+|admissions?|intake|nop|nhan|xet)\b.{0,60}"
    r"\b(?:rolling|(?:year|all)[ -]round|any ?time|quanh nam|bat (?:ky|cu) luc nao)\b"
)


def _is_closing(before: str, after: str) -> bool:
    """Ngày đứng giữa hai đoạn chữ này có phải là ngày thôi nhận hồ sơ không."""
    before, after = (plain(LOOKALIKE.sub("x", side)) for side in (before, after))
    if ELSE.match(after) or SINCE.search(before):
        return False
    if topics := list(TOPIC.finditer(before)):
        nearest = topics[-1]
        # "Mở đơn 01/10/2026" với "mở đơn đến 15/01/2027"
        is_open_until = nearest.lastgroup == "opening" and UNTIL.search(before[nearest.end() :])
        return nearest.lastgroup == "closing" or bool(is_open_until)
    # "30/06/2027 là hạn cuối"
    following = TOPIC.search(after[:NEAR])
    return bool(following) and following.lastgroup == "closing"


def _allows(day: Day, before: str, known: set[Day]) -> bool:
    if is_known(day, known):
        return True
    # "Trước 16/02/2027" cũng là hạn 15/02/2027
    if not (day.day and day.year and BEFORE.search(plain(before))):
        return False
    try:
        return _day_of(date(day.year, day.month, day.day) - timedelta(days=1)) in known
    except ValueError:
        return False


def _day_of(day: date) -> Day:
    return Day(day.day, day.month, day.year)


def names_other_deadline(sentence: str, known: set[Day]) -> bool:
    """Câu có một hạn nộp mà dữ liệu đã kiểm không có."""
    places = day_places(sentence)
    gaps = [sentence[place.end : later.start] for place, later in pairwise(places)]
    ends = [not (len(gap) <= RANGE_GAP and RANGE.search(plain(gap))) for gap in gaps]
    return any(
        is_end and not _allows(day, sentence[:start], known) and _is_closing(sentence[:start], sentence[end:])
        for (start, end, day), is_end in zip(places, [*ends, True], strict=False)
        # Chưa có hạn nào đã kiểm thì "khoảng tháng 3 tới tháng 5 hằng năm" không trái với gì, lại có ích
        if known or day.year
    )


def denies_state(sentence: str, facts: ScholarshipFacts) -> bool:
    """Câu nói ngược với tình trạng đã kiểm: còn hạn mà bảo đã đóng, đã đóng mà bảo còn nhận."""
    said = plain(LOOKALIKE.sub("x", sentence))
    if facts.state == "open" and STOPPED.search(said):
        return True
    if facts.state in ("closed", "reopening") and STILL_OPEN.search(said):
        return True
    return any(entry.date for entry in facts.deadlines) and bool(ANY_TIME.search(said))


def without_stray_claims(text: str, facts: ScholarshipFacts) -> str:
    # Dòng dữ kiện do code dựng thì giữ. Dòng giả dạng nó trong chữ cào đã bị without_fake_facts bỏ từ trước
    checked = {line for line in text.splitlines() if FAKE_FACT.search(plain(line))}
    entries = facts.deadlines
    days = {_day_of(date.fromisoformat(entry.date)) for entry in entries if entry.date}
    notes = [f"{entry.appliesTo} {entry.note}" for entry in entries]
    known = with_months(days.union(*map(days_in, [*checked, *notes])))
    scores = checked_scores("\n".join(checked))

    def is_stray(part: str) -> bool:
        return names_other_deadline(part, known) or denies_state(part, facts) or denies_score(part, scores)

    lines = []
    for line in text.splitlines():
        parts = [line] if line in checked else SENTENCE.split(line)
        kept = [part for part in parts if line in checked or not is_stray(part)]
        if len(kept) == len(parts):
            lines.append(line)
        elif kept:
            lines.append(" ".join(kept))
    return "\n".join(lines)


def clean_text(doc: Doc) -> str:
    """Chữ của một tài liệu trước khi model đọc. Cẩm nang do nhóm viết nên giữ nguyên."""
    if doc.kind == "handbook":
        return doc.text
    text = without_orders(doc.text)
    return without_stray_claims(text, doc.facts) if doc.facts else text
