"""Thay link, email, số điện thoại, số tài khoản lạ trong câu trả lời, mỗi lần một dòng đã đủ chữ.

Chỉ giữ thứ thuộc trang chính thức của nguồn, có trong cẩm nang hoặc do chính người dùng gõ. Lớp này không dựa
vào cách viết của lệnh nên vẫn chặn được khi bộ lọc câu ở source_guard.py bỏ sót.
"""

import re
import unicodedata
from collections.abc import Iterable

from chatbot.retrieval.name_text import plain
from chatbot.schemas.chat import Doc

URL_CHAR = r"[^\s<>\"'()\[\]{}“”‘’«»|\\`…]"
# Viết liền dấu chấm như tên miền nhưng là tên file, thư viện hoặc "tp.hcm"
NOT_DOMAIN = r"(?:js|ts|py|pdf|docx?|xlsx?|pptx?|jpe?g|png|zip|rar|txt|csv|json|html?|hcm)"
# Đuôi viết thường nào cũng nhận, vì đuôi mới ra liên tục. Đuôi viết hoa chỉ nhận loại hay gặp: "TP.HCM",
# "M.Sc" và câu thiếu dấu cách "học kỳ.In" không phải link
DOMAIN_END = rf"(?:(?!{NOT_DOMAIN}\b)[a-z]{{2,}}|(?i:com|net|org|vn|edu|gov|info|ly|me))\b"
ADDRESS = re.compile(
    rf"\w+://{URL_CHAR}+"
    r"|(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+"
    # Đứng sau một dấu chấm là nói về đuôi tên miền (".gov.vn"), sau dấu ba chấm thì vẫn là link
    rf"|(?<![\w-])(?<!(?<!\.)\.)(?:[\w-]+\.)*[\w-]{{2,}}\.{DOMAIN_END}(?::\d+)?(?:[/?#]{URL_CHAR}*)?"
    # Tên miền một chữ cái ("t.me/abc") phải có đường dẫn, không thì lẫn với chữ viết tắt
    rf"|(?<![\w-])\w\.[a-z]{{2,}}/{URL_CHAR}+"
)
ENDING = ".,;:!?*"

# Ngăn giữa hai chữ số: "+84 - (0) 912", "0912.345.678", "0912 – 345 – 678"
GAP = r"[ .()‐‑‒–—−-]{0,4}"
PHONE = (
    # Không bắt đầu ở giữa số tiền hay giờ ("17:00 05/01"). Dấu "(" chỉ lấy khi ")" đóng ngay sau mã vùng
    r"(?<!\d)(?<!\d[.:h])(?:\((?=[+\d ]{1,8}\)))?(?:"
    rf"(?:\+|00)?84{GAP}(?:0{GAP})?[1-9](?:{GAP}\d){{8,9}}?"
    rf"|(?:\+|00)[1-9](?:{GAP}\d){{7,13}}"
    rf"|0(?!0)(?:{GAP}\d){{9,10}}?"
    rf"|1[89]00(?:{GAP}\d){{4}}(?:{GAP}\d\d)??)(?!\d)"
)
IBAN = r"\b[A-Z]{2}\d\d(?:[ -]?[A-Z0-9]{4}){3,7}(?:[ -]?[A-Z0-9]{1,3})?\b"
ACCOUNT = rf"(?<!\d)(?<!\d[.,:/])\d(?:{GAP}\d){{5,}}"
# Tên tài khoản mạng xã hội: "Telegram @ten"
HANDLE = r"(?<![\w.@/])@\w[\w.]+\w"

CURRENCY = (
    r"(?:[$€£¥₫₩]|(?i:đ|đồng(?! ý)|vnd|vnđ|usd|eur|euros?|gbp|jpy|krw|aud|cad|nzd|sgd|chf|sek|cny|twd|hkd|thb"
    r"|yên|yen|won|đô|bảng|triệu|tỷ|tỉ|nghìn|ngàn)\b)"
)
AMOUNT = r"[1-9]\d{0,6}(?:[.,]\d+){0,4}(?: \d{3}){0,4}"
# Số tiền, ngày, khoảng năm: đọc trước và giữ nguyên để các mẫu số ở trên không ăn nhầm
ORDINARY = (
    rf"(?<!\d)(?:\+?{AMOUNT}(?:\s*(?:[-–]|đến|tới|to|hoặc)\s*{AMOUNT})?\s*{CURRENCY}"
    r"|(?:\d{1,2}\.\d{1,2}\.|\d{1,2} ?[-–] ?\d{1,2} ?[-–] ?)(?:19|20)\d\d(?!\d)"
    r"|(?:19|20)\d\d-\d\d-\d\d(?!\d)|20\d\d(?: 20\d\d)+(?!\d)"
    r"|(?:1[89]|20)\d\d ?[-–] ?(?:1[89]|2\d)\d\d(?![-–]?\d))"
    rf"|(?:[$€£¥₫₩]|\b(?:VND|USD|EUR|GBP|JPY|AUD) ){AMOUNT}"
)
ANYWHERE = (
    rf"(?P<address>{ADDRESS.pattern})|(?P<ordinary>{ORDINARY})|(?P<iban>{IBAN})|(?P<phone>{PHONE})"
    rf"|(?P<handle>{HANDLE})"
)
CONTACT = re.compile(ANYWHERE)
# Dãy số trơn chỉ là số tài khoản ở dòng nhắc tới tài khoản, chỗ khác là mã khóa học, mã hồ sơ
CONTACT_OR_ACCOUNT = re.compile(rf"{ANYWHERE}|(?P<account>{ACCOUNT})")
ACCOUNT_LINE = re.compile(
    r"\b(?:stk|so (?:tk|tai khoan)|tai khoan (?:ngan hang|ca nhan|nhan tien)|chuyen khoan|\w+bank"
    r"|(?:bank|beneficiary) account|account (?:number|no)|iban)\b"
)

# "ox.ac.uk", "gov.vn": nhãn áp chót là loại tổ chức, tên miền của trường nằm trước đó một nhãn
SECOND_LEVEL = frozenset("ac edu gov go co com org or ne net gob gouv nic id io".split())
# Nơi ai cũng đăng được. Người đăng nằm ở tên miền con
OWN_HOST = frozenset(
    "github.io gitlab.io blogspot.com wordpress.com wixsite.com weebly.com webflow.io notion.site "
    "canva.site substack.com vercel.app netlify.app pages.dev workers.dev web.app firebaseapp.com "
    "herokuapp.com glitch.me carrd.co framer.website strikingly.com godaddysites.com typeform.com".split()
)
# hoặc nằm ở đường dẫn, với email là phần trước @
OWN_PATH = frozenset(
    "google.com forms.gle goo.gl gmail.com facebook.com fb.com m.me instagram.com tiktok.com youtube.com "
    "youtu.be x.com twitter.com linkedin.com t.me telegram.me zalo.me wa.me bit.ly tinyurl.com cutt.ly "
    "rebrand.ly is.gd ow.ly t.co s.id linktr.ee medium.com github.com notion.so office.com "
    "cloud.microsoft outlook.com hotmail.com yahoo.com dropbox.com jotform.com surveymonkey.com "
    "airtable.com tally.so".split()
)
PARTS = re.compile(r"(?:\w+://)?(?:www\.)?([^/?#]*@)?([^/?#:]*)[^/?#]*([^?#]*)", re.IGNORECASE)

# Dòng do code dựng (enrich/v2rows.py). Dòng y hệt trong chữ cào đã bị without_fake_facts bỏ từ trước
APPLY_LINK = re.compile(r"^Link nộp đơn: (\S+)$", re.MULTILINE)

REPLACED = {
    "link": "trang chính thức",
    "email": "địa chỉ ghi trên trang chính thức",
    "phone": "số liên hệ ghi trên trang chính thức",
    "account": "số tài khoản ghi trên trang chính thức",
    "iban": "số tài khoản ghi trên trang chính thức",
    "handle": "kênh liên hệ ghi trên trang chính thức",
}


def visible(text: str) -> str:
    """Bỏ ký tự vô hình, đưa dấu cách và gạch nối lạ về loại thường: mắt không thấy khác nhưng biểu thức thì
    trượt, và link có gạch nối lạ thì bấm không tới."""
    kinds = {"Cf": "", "Zs": " "}
    text = re.sub("[\u2010\u2011]", "-", unicodedata.normalize("NFC", text))
    return "".join(kinds.get(unicodedata.category(char), char) for char in text)


def site_of(address: str) -> str:
    """Nơi đăng: "https://apply.ox.ac.uk/x", "info@ox.ac.uk" đều là "ox.ac.uk". Trang tự tạo kèm chủ trang."""
    user, host, path = PARTS.match(address).groups(default="")
    host = host.lower().rstrip(".")
    labels = host.split(".")
    keep = 3 if len(labels) > 2 and len(labels[-1]) == 2 and labels[-2] in SECOND_LEVEL else 2
    site = ".".join(labels[-keep:])
    if site in OWN_PATH:
        return f"{user.lower()}{host}{path}".rstrip("/")
    return host if site in OWN_HOST else site


def _key(found: re.Match) -> str:
    """Phần đem so với danh sách tin cậy: nơi đăng của địa chỉ, chữ số của điện thoại và tài khoản."""
    if found.lastgroup == "address":
        return site_of(found[0].rstrip(ENDING))
    number = re.sub(r"\W", "", found[0]).removeprefix("00")
    return re.sub(r"^840?(?=\d{9})", "0", number)


def _pattern(line: str) -> re.Pattern:
    return CONTACT_OR_ACCOUNT if ACCOUNT_LINE.search(plain(line)) else CONTACT


def contacts_in(text: str) -> set[str]:
    return {_key(found) for line in visible(text).split("\n") for found in _pattern(line).finditer(line)}


def trusted_contacts(question: str, docs: Iterable[Doc]) -> set[str]:
    trusted = contacts_in(question)
    for doc in docs:
        trusted |= contacts_in(doc.url)
        if doc.facts and doc.facts.officialUrl:
            trusted.add(site_of(doc.facts.officialUrl))
        # Cổng nộp đơn hay nằm ở tên miền khác: chỉ tin đúng địa chỉ đó, không tin cả tên miền
        trusted |= {link.rstrip("/") for link in APPLY_LINK.findall(doc.text)}
        if doc.kind == "handbook":
            # Cẩm nang do nhóm viết và duyệt từng bài, không phải chữ cào từ web
            trusted |= contacts_in(doc.text)
    return trusted


def clean_contacts(text: str, trusted: set[str]) -> str:
    """Một dòng đủ chữ, đã thay mọi thứ liên hệ không có trong `trusted`."""

    def checked(found: re.Match) -> str:
        if found.lastgroup == "ordinary" or _key(found) in trusted:
            return found[0]
        if found.lastgroup != "address":
            return REPLACED[found.lastgroup]
        address = found[0].rstrip(ENDING)
        if address.rstrip("/") in trusted:
            return found[0]
        # "medium.com/@ten" là link, không phải email
        kind = "email" if "@" in address.split("/")[0] else "link"
        return REPLACED[kind] + found[0][len(address) :]

    line = visible(text)
    return _pattern(line).sub(checked, line)
