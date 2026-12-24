"""Câu trả lời dạng danh sách do code viết thẳng từ dữ liệu, không qua model.

Để model viết thì đo trên devV2FixC và probeV2C: đưa 10 học bổng chỉ kể 4–5, có câu đọc "GPA 7.5/10" là cao
hơn 3.0 trên thang 4 rồi bảo không nộp được, có câu mất ngày cuối kỳ nhận hồ sơ. Câu hỏi đòi thêm điều phải
đọc tài liệu mới biết (điều kiện, hồ sơ, nên chọn cái nào) thì vẫn để model viết.
"""

import re
from datetime import date

from chatbot.data.deadline_scope import only_europeans
from chatbot.enrich.normalize import gpa_on_four
from chatbot.llm.answer_fixes import vietnamese_numbers
from chatbot.llm.answer_notes import rest_note
from chatbot.llm.list_opening import opening
from chatbot.llm.source_guard import without_orders
from chatbot.retrieval.amount_words import read_amount
from chatbot.retrieval.deadlines import short
from chatbot.retrieval.name_text import plain
from chatbot.retrieval.question_kind import asks_more
from chatbot.retrieval.regions import VIETNAMESE_NAMES
from chatbot.schemas.chat import DeadlineEntry, NumberedDoc, ScholarshipFacts

# So trên chữ thường, bỏ dấu
ASKED = {
    "IELTS tối thiểu": re.compile(r"\b(?:ielts|toefl|tieng anh|english)\b"),
    "GPA tối thiểu": re.compile(r"\b(?:gpa|diem trung binh|hoc luc)\b"),
    "Giá trị": re.compile(
        r"\b(?:tien(?! si)|gia tri|tri gia|muc|hoc phi|sinh hoat phi|amount|stipend|tuition)\b"
    ),
    "Phạm vi tài trợ": re.compile(r"\b(?:toan phan|ban phan|full\w*|partial)\b"),
}
GPA = re.compile(r"^([\d.]+)/([\d.]+)")
MAX_DAYS = 3
# Ghi chú dài hơn chừng này thì dòng danh sách khó đọc, người dùng xem ở thẻ nguồn
MAX_SCOPE, MAX_VALUE = 60, 100
UNSURE = "học bổng còn hạn hoặc chưa rõ hạn"


def field(doc: NumberedDoc, label: str) -> str:
    """Một dòng của "Thông tin chính". Chữ cào từ web đã bị bỏ mọi dòng trông giống vậy."""
    found = re.search(rf"^{label}: (.+)$", doc.text, re.MULTILINE)
    return found[1].strip() if found else ""


def _day(entry: DeadlineEntry) -> str:
    scope = short(entry.appliesTo)
    return f"{date.fromisoformat(entry.date):%d/%m/%Y}" + (
        f" ({scope})" if 0 < len(scope) <= MAX_SCOPE else ""
    )


def deadline_text(facts: ScholarshipFacts, today: date, since: date | None = None) -> str:
    """`since`: câu hỏi lọc "hạn nộp từ ngày này trở đi". Học bổng nhiều đợt thì ghi đợt còn nằm sau mốc đó:
    ghi ba hạn gần nhất thì có dòng toàn hạn trước mốc, đọc như kể nhầm (lỗi gặp ở lượt testV2)."""
    ours = [e for e in facts.deadlines if e.date and not only_europeans(e.appliesTo)]
    awards, schools = ([e for e in ours if e.kind == kind] for kind in ("scholarship", "admission"))
    if facts.state == "closed":
        return f"đã hết hạn ngày {_day(awards[-1])}" if awards else "đã hết hạn kỳ này"
    if facts.state == "reopening":
        return "kỳ gần nhất đã đóng, chưa có hạn của kỳ sau"

    coming = [entry for entry in awards if entry.date >= today.isoformat()]
    coming = [entry for entry in coming if since and entry.date >= since.isoformat()] or coming
    text = "chưa rõ hạn nộp"
    if facts.state == "open" and coming:
        left = (date.fromisoformat(coming[0].date) - today).days
        first = f"{_day(coming[0])}, {f'còn {left} ngày' if left else 'hôm nay là ngày cuối'}"
        later = [_day(entry) for entry in coming[1:MAX_DAYS]]
        text = f"hạn nộp {first}" + (f"; mốc khác {', '.join(later)}" if later else "")
    if schools and schools[-1].date < today.isoformat():
        return f"{text}; các hạn nộp đơn vào trường đã biết đều đã qua"
    school = next((entry for entry in schools if entry.date >= today.isoformat()), None)
    if school and not (coming and coming[0].date <= school.date):
        text += f"; phải nộp đơn vào trường trước, hạn {_day(school)}"
    return text


def _value(doc: NumberedDoc, label: str) -> str:
    value = without_orders(field(doc, label))[:MAX_VALUE]
    if not value:
        return ""
    if label == "Phạm vi tài trợ":
        return f"tài trợ {value.split(' (')[0].lower()}"
    if label == "Giá trị":
        return f"trị giá {value}"
    if label == "GPA tối thiểu" and (score := GPA.match(value)):
        on_four = gpa_on_four(float(score[1]), float(score[2]))
        if on_four and float(score[2]) != 4:
            value += f", tức khoảng {on_four:.1f}/4.0"
    return f"{label} {value}"


def _line(doc: NumberedDoc, labels: list[str], with_place: bool, today: date) -> str:
    place = field(doc, "Quốc gia")
    where = f" ({VIETNAMESE_NAMES.get(place, place)})" if with_place and place else ""
    since = date.fromisoformat(doc.totals.after) if doc.totals and doc.totals.after else None
    days = deadline_text(doc.facts, today, since)
    parts = [days, *(_value(doc, label) for label in labels)]
    said = vietnamese_numbers("; ".join(part for part in parts if part))
    return f"- **{without_orders(doc.title)}**{where}: {said} [{doc.n}]"


def list_answer(question: str, docs: list[NumberedDoc], today: date) -> str:
    """Cả câu trả lời. Rỗng khi câu hỏi không phải tìm danh sách, hoặc phải để model đọc tài liệu."""
    found = list({doc.n: doc for doc in docs if doc.totals and doc.facts}.values())
    asked = plain(question)
    if not found or found[0].totals.asksMore or asks_more(question):
        return ""

    # "Từ 100.000 yên trở lên" không có chữ "giá trị" nhưng vẫn là hỏi theo số tiền
    labels = [
        label
        for label, about in ASKED.items()
        if about.search(asked) or (label == "Giá trị" and read_amount(question))
    ]
    has_places = len({field(doc, "Quốc gia") for doc in found}) > 1 or not found[0].totals.found
    totals = found[0].totals
    # Trang không ghi điểm thì chưa chắc nộp được: kể riêng, để người hỏi biết là còn chúng
    unsure = [] if not totals.found else [doc for doc in found if not doc.stated]
    lines = "\n".join(_line(doc, labels, has_places, today) for doc in found if doc not in unsure)
    if unsure:
        lead = f"Có thêm {totals.unstated} {UNSURE} mà không ghi {totals.needs}, bạn nên hỏi lại"
        others = "\n".join(_line(doc, [], has_places, today) for doc in unsure)
        lines = "\n\n".join(part for part in (lines, f"{lead} đơn vị cấp:\n\n{others}") if part)
    notes = []
    if totals.found and totals.unstated and not unsure:
        notes.append(f"Ngoài ra có {totals.unstated} {UNSURE} mà không ghi {totals.needs}.")
    if any(doc.facts.state == "unknown" for doc in found):
        notes.append("Học bổng nào chưa rõ hạn thì bạn mở thẻ nguồn để xem trang của đơn vị cấp.")
    notes.append(rest_note(lines, docs))
    ending = " ".join(note for note in notes if note)
    return "\n\n".join(part for part in (opening(docs), lines, ending) if part)
