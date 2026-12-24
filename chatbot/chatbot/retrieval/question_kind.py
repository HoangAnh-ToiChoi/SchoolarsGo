"""Đọc kiểu câu hỏi bằng code: tìm danh sách, chỉ hỏi bản còn nộp được, đòi toàn phần, hỏi theo ngành.

So trên chữ thường bỏ dấu của câu đã viết lại và bản tiếng Anh.
"""

import re
from collections.abc import Collection
from datetime import date

from chatbot.retrieval.list_words import DEGREES
from chatbot.retrieval.name_text import plain, words
from chatbot.retrieval.name_words import GENERIC
from chatbot.retrieval.regions import PEOPLE_OF, SHORT_NAMES, place_name
from chatbot.schemas.chat import Filters, Understanding

LIST = re.compile(
    r"\b(nhung|cac|mot so|vai|tat ca|bao nhieu) (hoc bong|suat hoc bong|chuong trinh)\b"
    r"|\bhoc bong (nao|gi|khac|tuong tu)\b|\bco hoc bong( \w+){1,3} nao\b"
    r"|\b(danh sach|liet ke|ke ten|goi y)\b|\bco nhung (cai|loai|suat) (nao|gi)\b"
    r"|\b(list|other|similar|which|what|all|any) (of )?(the )?([a-z']+ ){0,2}scholarships\b"
)
# "Nên chọn học bổng nào giữa A và B" hỏi về đúng A và B
COMPARE = re.compile(
    r"\b(so sanh|khac nhau|khac gi|giong nhau|compare|comparison|versus|vs|difference)\b"
    r"|\bnen (chon|nop|apply|dang ky)\b"
)
OPEN = re.compile(
    r"\bcon (hoc bong|suat|chuong trinh)\b|\b(con|dang|van)( \w+){0,3} (mo|han|nop|nhan|kip|ung tuyen)\b"
    r"|\b(nop|ung tuyen|apply|dang ky)( ho so)? (duoc|kip|ngay)\b|\bco the (nop|ung tuyen|apply|dang ky)\b"
    r"|\bsap (het han|dong|toi han|den han)\b|\bhop voi (toi|minh|em)\b"
    r"|\b(still|currently) (open|available|accepting)\b|\bopen (now|for applications?)\b"
)
# Điều phải đọc tài liệu mới trả lời được: danh sách hạn nộp do code viết thì không đủ
MORE = re.compile(
    r"\b(?:dieu kien(?! (?:ielts|gpa))|yeu cau(?! (?:toi thieu )?(?:ielts|gpa|toefl|tieng anh))|tieu chi"
    r"|can (?:gi|nhung gi)|doi hoi|bac nao|mat phi|ho so|giay to|cach|lam sao|the nao|quy trinh|cac buoc"
    r"|phong van|nen|phu hop|hop voi|tot nhat|tot hon|cao nhat|de (?:nhat|xin|dau)|vi sao|tai sao|so sanh"
    r"|khac (?:nhau|gi)|uu tien|chuan bi|link|website|trang web|nop o dau|quyen loi|ho tro gi|duoc gi"
    r"|bao gom|nganh|linh vuc|bao lau"
    r"|requirements?|eligib\w*|criteria|documents?|how|why|best|compare|covers?|benefits?)\b"
)
# "Đã đóng học phí" là chuyện khác. "Đã hết hạn chưa" hỏi cả bản còn mở. "Hết hạn rồi", "không còn nhận hồ sơ"
# cũng là đã đóng; "sắp hết hạn rồi", "gần đóng rồi", "hết hạn trong tháng 3" thì không
CLOSED = re.compile(
    r"\b(?:(?:da|vua) (?:het han|qua han|ket thuc|ngung nhan|dong(?! (?:hoc )?(?:phi|tien)))"
    r"|(?<!\bsap )(?<!\bgan )(?<!\bchua )(?<!\bsap sua )(?<!\bchuan bi )"
    r"(?:het han|qua han|dong (?:don|ho so)|dong) roi|(?:khong|het) con nhan (?:ho so|don))\b"
    r"(?!(?: \w+){0,3} chua\b)"
)
# Sau "X đóng rồi" mà hỏi tiếp "có học bổng nào khác", "còn cái nào đang mở": chữ "đã đóng" nói về X,
# người hỏi cần bản còn nộp được
THEN_ASKS = re.compile(
    r"\b(?:hoc bong|suat|chuong trinh|cai|loai) (?:\w+ ){0,2}?(?:nao|gi|khac)\b|\bkhac(?! (?:nhau|gi|biet))\b"
    r"|\b(?:con|dang|van)(?: \w+){0,3} (?:mo|nhan|nop duoc)\b|\b(?:thay the|tuong tu)\b"
)
SOONEST = re.compile(
    r"\bsap (het|toi|den) han\b|\bsap dong\b|\bhan (nop )?(ho so )?(gan|som) nhat\b"
    r"|\b(nearest|earliest|soonest) (application )?deadlines?\b|\b(closing|expiring) soon\b"
)
PLACES = SHORT_NAMES | PEOPLE_OF
# Câu chỉ gồm chừng này chữ, tên nước và bậc học là câu tìm danh sách: "Canada scholarships for Vietnamese"
SEARCHING = PLACES | frozenset(
    "a all and any are at available bachelor currently degree doctoral for full fully funded graduate in "
    "international is list master masters now of offered open phd postgraduate scholarship scholarships "
    "still student students study that the there to undergraduate vietnam vietnamese what which with".split()
)
# Chữ hay gặp ở câu tìm danh sách bằng tiếng Anh mà không phải ngành hay chủ đề
FILLER = (
    GENERIC
    | PLACES
    | frozenset(
        "about abroad accept accepting after all already also am any anyone are as available be before "
        "between by can close closed closes closing coming could current currently do does due earlier "
        "earliest end ended ending ends expire expired expires expiring find finished first former get "
        "give good has have help hybrid i if is it last late later latest level levels living longer me "
        "monthly more my name near nearest need needed no now offer offered offering offers onward onwards "
        "other out passed please possible process require required requires ride scores see show since "
        "slots some soon soonest still submit suggest that their there these they this through time today "
        "tomorrow type types until up upcoming want week weeks whose will within would january february "
        "march april may june july august september october november december jan feb mar apr jun jul aug "
        "sep sept oct nov dec monday tuesday wednesday thursday friday saturday sunday apart aside besides "
        "beyond except excluding including".split()
    )
)
# "IT" viết hoa là ngành, viết thường là đại từ
FIELD_CODE = re.compile(r"\b(?:IT|AI|CS)\b")
FULL = re.compile(r"\btoan phan\b|\bfull(y)?[ -](funded|funding|scholarships?|ride)\b")


def _text(understanding: Understanding) -> str:
    return plain(f"{understanding.rewrittenVi}\n{understanding.queryEn}")


def asks_list(understanding: Understanding) -> bool:
    text = _text(understanding)
    return bool(LIST.search(text)) and not COMPARE.search(text)


def asks_compare(understanding: Understanding) -> bool:
    return bool(COMPARE.search(_text(understanding)))


def asks_open(understanding: Understanding) -> bool:
    """Chỉ hỏi bản còn nộp được. Hỏi theo khoảng hạn nộp cũng vậy: người hỏi định nộp."""
    filters = understanding.filters
    return bool(filters.deadlineAfter or filters.deadlineBefore or OPEN.search(_text(understanding)))


def asks_more(question: str) -> bool:
    return bool(MORE.search(plain(question)))


def asks_closed(understanding: Understanding) -> bool:
    """Hỏi các bản đã hết hạn. Nhắc một học bổng đã đóng rồi hỏi cái khác thì không phải."""
    text = plain(understanding.rewrittenVi)
    found = CLOSED.search(text)
    return bool(found) and not THEN_ASKS.search(text, found.end())


def asks_soonest(understanding: Understanding) -> bool:
    return bool(SOONEST.search(_text(understanding)))


def asks_full(understanding: Understanding) -> bool:
    return bool(FULL.search(_text(understanding)))


def _words_beyond(understanding: Understanding, known: frozenset[str]) -> set[str]:
    filters = understanding.filters
    # Model có lần để nguyên chữ Việt không dấu trong câu tiếng Anh: "Phap scholarship thac si"
    country = f"{filters.country} {place_name(filters.country)}" if filters.country else ""
    kept = words(plain(f"{country} {DEGREES.get(filters.degree or '', '')}"))
    return {word for word in words(plain(understanding.queryEn)) if not word.isdigit()} - known - set(kept)


def has_topic(understanding: Understanding, named: Collection[str] = ()) -> bool:
    """Còn đòi ngành hay chủ đề ("agriculture scholarships in Japan"), thứ bộ lọc của SQL không có.

    `named`: chữ đã khớp tên học bổng, như "Oxford" trong "Oxford PhD scholarships".
    """
    if understanding.intent == "sql" and understanding.queryEn == understanding.rewrittenVi:
        # Bước hiểu câu hỏi hỏng: queryEn là câu gốc tiếng Việt, không đọc ra chủ đề được
        return False
    beyond = _words_beyond(understanding, FILLER) - set(named)
    return bool(FIELD_CODE.search(understanding.queryEn) or beyond)


def only_filters(understanding: Understanding) -> bool:
    """Ngoài nước và bậc học thì không hỏi gì thêm: "Học bổng Canada dành cho người Việt"."""
    filters = understanding.filters
    if not (filters.country or filters.degree) or COMPARE.search(_text(understanding)):
        return False
    return not _words_beyond(understanding, SEARCHING)


def has_filters(filters: Filters) -> bool:
    return bool(filters.model_dump(exclude={"scholarshipId"}, exclude_none=True))


def has_limits(filters: Filters, today: date) -> bool:
    """Điều kiện chỉ nhánh SQL lọc được: tìm theo nghĩa không so được ngày và điểm."""
    # LLM hay điền "từ hôm nay" cho câu hỏi còn nộp được: hai nhánh đều đã bỏ bản hết hạn
    is_ahead = bool(filters.deadlineAfter and filters.deadlineAfter > today)
    return is_ahead or any((filters.deadlineBefore, filters.maxIelts, filters.maxGpa))
