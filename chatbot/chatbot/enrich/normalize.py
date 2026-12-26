"""Chuẩn hóa định dạng một bản ghi học bổng từ mọi nguồn (v1 đã làm giàu, học bổng chính phủ, Erasmus, DAAD…).

Chỉ đổi cách viết, không đổi nghĩa: ngày → ISO, tiền → mã ISO, bậc học → enum, nước → tên tiếng Anh như bảng
scholarships, link → dạng chuẩn để so trùng. Không đọc được thì trả None để nơi gọi ghi `issues`, không đoán.
"""

import hashlib
import json
import re
import unicodedata
from datetime import date
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from chatbot.enrich.check import dates_in

# Tăng khi đổi luật chuẩn hóa: bản ghi mang số cũ cần chạy lại
NORMALIZE_VERSION = 1
REVIEW_ALIASES = {"machine": "pending", "unsure": "pending"}
REVIEW_STATUSES = ("pending", "autoApproved", "approved", "rejected")
DEGREES = {
    "Bachelor": ("bachelor", "undergraduate", "cử nhân", "đại học", "bsc", "ba "),
    "Master": ("master", "msc", "ma ", "mba", "thạc sĩ", "postgraduate taught"),
    "PhD": ("phd", "doctoral", "doctorate", "tiến sĩ"),
    "Postdoc": ("postdoc", "post-doctoral", "sau tiến sĩ"),
    "NonDegree": ("non-degree", "short course", "exchange", "trao đổi", "ngắn hạn", "language course"),
}
CURRENCIES = {
    "a$": "AUD", "au$": "AUD", "c$": "CAD", "ca$": "CAD", "nz$": "NZD", "hk$": "HKD", "s$": "SGD",
    "us$": "USD", "$": "USD", "£": "GBP", "€": "EUR", "₩": "KRW", "₫": "VND", "đồng": "VND", "vnd": "VND",
    "won": "KRW", "yen": "JPY", "円": "JPY", "euro": "EUR", "pound": "GBP", "dollar": "USD", "%": "%",
}  # fmt: skip
ISO_CODE = re.compile(r"^[A-Z]{3}$")
# Tên nước theo cột country của bảng scholarships (tiếng Anh)
COUNTRIES = {
    "anh": "United Kingdom", "uk": "United Kingdom", "vương quốc anh": "United Kingdom",
    "england": "United Kingdom",
    "mỹ": "United States", "hoa kỳ": "United States", "usa": "United States", "us": "United States",
    "united states of america": "United States", "úc": "Australia", "đức": "Germany", "pháp": "France",
    "nhật": "Japan", "nhật bản": "Japan", "hàn quốc": "South Korea", "korea": "South Korea",
    "republic of korea": "South Korea", "hà lan": "Netherlands", "the netherlands": "Netherlands",
    "thổ nhĩ kỳ": "Turkey", "türkiye": "Turkey", "hungary": "Hungary", "trung quốc": "China",
    "new zealand": "New Zealand", "canada": "Canada", "ý": "Italy", "bỉ": "Belgium", "thụy điển": "Sweden",
    "thụy sĩ": "Switzerland", "đài loan": "Taiwan", "singapore": "Singapore", "ireland": "Ireland",
    "ấn độ": "India", "nga": "Russia", "liên bang nga": "Russia", "ba lan": "Poland", "séc": "Czech Republic",
    "czechia": "Czech Republic", "ru-ma-ni": "Romania", "rumani": "Romania", "bun-ga-ri": "Bulgaria",
    "bulgari": "Bulgaria", "mông cổ": "Mongolia", "campuchia": "Cambodia", "cu-ba": "Cuba",
    "ma-rốc": "Morocco", "mô-dăm-bích": "Mozambique", "áo": "Austria", "tây ban nha": "Spain",
    "bồ đào nha": "Portugal", "phần lan": "Finland", "na uy": "Norway", "đan mạch": "Denmark",
    "thái lan": "Thailand", "lào": "Laos",
}  # fmt: skip
TRACKING = re.compile(r"^(utm_\w+|fbclid|gclid|ref|mc_\w+)$", re.IGNORECASE)
# Như TRACKING nhưng không tính "ref": có trang dùng tham số này để mở đúng nội dung
PERSONAL = re.compile(r"^(?:utm_\w+|fbclid|gclid|mc_\w+)(?:=|$)", re.IGNORECASE)
VI_DATE = re.compile(r"\b(\d{1,2})\s*(?:/|-|\.|tháng)\s*(\d{1,2})\s*(?:/|-|\.|năm)\s*(20\d\d)\b")


def fold(text: str) -> str:
    """Chữ thường, bỏ dấu, gộp khoảng trắng: dùng cho so khớp, không dùng để hiển thị."""
    plain = unicodedata.normalize("NFKD", text.replace("đ", "d").replace("Đ", "D"))
    plain = "".join(char for char in plain if not unicodedata.combining(char))
    return " ".join(re.sub(r"[^\w%$£€]+", " ", plain.casefold()).split())


def iso_date(value) -> str | None:
    """'2027-01-15', '15 January 2027', 'Jan 15, 2027', '15/01/2027' (ngày/tháng kiểu Việt Nam) → ISO."""
    if isinstance(value, date):
        return value.isoformat()
    if not value:
        return None
    text = str(value).strip()
    found = dates_in(text)
    if not found:
        for day, month, year in VI_DATE.findall(text.lower()):
            try:
                found.add(date(int(year), int(month), int(day)))
            except ValueError:
                continue
    return min(found).isoformat() if len(found) == 1 else None


def currency(value: str | None) -> str | None:
    if not value:
        return None
    text = value.strip()
    if ISO_CODE.match(text.upper()) and text.upper() not in ("THE", "AND"):
        return text.upper()
    lowered = text.lower()
    for symbol in sorted(CURRENCIES, key=len, reverse=True):
        if symbol in lowered:
            return CURRENCIES[symbol]
    return None


def degrees(values) -> list[str]:
    found = []
    for value in values if isinstance(values, list) else [values]:
        text = f" {str(value or '').lower()} "
        for name, keys in DEGREES.items():
            if (value == name or any(key in text for key in keys)) and name not in found:
                found.append(name)
    return found


def country(value: str | None) -> str | None:
    if not value:
        return None
    key = value.strip().lower()
    return COUNTRIES.get(key) or COUNTRIES.get(fold(key)) or value.strip()


def canonical_url(url: str | None) -> str | None:
    """Bỏ tham số theo dõi, #mảnh, '/' cuối, 'www.'; http và https coi là một (khóa so trùng)."""
    if not url or not re.match(r"^https?://", url.strip(), re.IGNORECASE):
        return None
    parts = urlsplit(url.strip())
    host = parts.netloc.lower().removeprefix("www.")
    query = urlencode([(k, v) for k, v in parse_qsl(parts.query) if not TRACKING.match(k)])
    return urlunsplit(("https", host, parts.path.rstrip("/") or "/", query, ""))


def without_tracking(url: str) -> str:
    """Link cho người bấm: chỉ bỏ tham số theo dõi, phần còn lại giữ nguyên từng chữ."""
    head, mark, query = url.partition("?")
    kept = [part for part in query.split("&") if not PERSONAL.match(part)]
    return f"{head}?{'&'.join(kept)}" if mark and kept else head


def gpa_on_four(value: float, scale: float | None) -> float | None:
    """Quy về thang 4 chỉ khi trang ghi rõ thang; không ghi thang thì không đổi (thang 4 hay 10 đều có)."""
    if not scale or scale <= 0 or value > scale:
        return None
    return round(value / scale * 4, 2)


def review_status(value: str | None) -> str:
    status = REVIEW_ALIASES.get(value or "pending", value or "pending")
    return status if status in REVIEW_STATUSES else "pending"


def content_hash(record: dict) -> str:
    """Hash phần nội dung (bỏ metadata): đổi nội dung thì chunk phải encode lại."""
    body = {key: value for key, value in record.items() if key not in ("meta", "issues")}
    return hashlib.sha256(
        json.dumps(body, ensure_ascii=False, sort_keys=True, default=str).encode()
    ).hexdigest()[:16]
