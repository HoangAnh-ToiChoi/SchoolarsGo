"""Che số điện thoại, email, số giấy tờ trong chữ người dùng trước khi gửi LLM bên ngoài (Groq).

Chỉ che ở prompt; Express vẫn lưu nguyên văn. Mẫu cố ý hẹp để không che nhầm GPA (3,6/4), IELTS (6.5),
năm, ngày (31/12/2026), số tiền (1.000.000.000 VND) hay uuid: che sót vẫn có thể xảy ra nên câu đồng ý
dặn người dùng đừng ghi các thông tin này.
"""

import re

EMAIL_MASK = "[email]"
PHONE_MASK = "[số điện thoại]"
ID_MASK = "[số giấy tờ]"

# Không dính vào chữ/số liền trước, không nằm giữa số thập phân, ngày, uuid, slug
_BEFORE = r"(?<![\w.,/+-])"
_AFTER = r"(?![\w/-]|[.,]\d)"

EMAIL = re.compile(r"[\w.%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
# Số VN: 0 hoặc (+)84, rồi đầu số di động 3/5/7/8/9 hay cố định 2, tổng 9–10 chữ số sau đầu 0
PHONE = re.compile(_BEFORE + r"(?:\+?84|0)[ .-]?[235789](?:[ .-]?\d){8,9}" + _AFTER)
# Mã nước hoặc số 0 trong ngoặc: "(+84) 912 345 678", "+84 (0) 912 345 678", "(028) 3829 1234"
PHONE_BRACKETS = re.compile(
    r"(?<![\w.,/+-])(?:\(\+?84\)[ .-]?(?:\(0\)|0)?|\+?84[ .-]?\(0\)|\(0(?=\d{2,3}\)))[ .-]?"
    r"[235789](?:[ .)-]{0,2}\d){8,9}" + _AFTER
)
# CCCD viết cách từng cụm 3 số, bắt đầu bằng mã tỉnh (0xx): "001 203 012 345". Số tiền không bắt đầu bằng 0
ID_SPACED = re.compile(_BEFORE + r"0\d{2}(?:[ .-]\d{3}){3}" + _AFTER)
_CURRENCY = r"(?!\s*(?:VND|VNĐ|vnđ|vnd|đ|đồng|USD|usd|EUR|eur|\$|triệu|tỷ))"
# CCCD 12 số, CMND 9 số (viết liền); hộ chiếu: 1 chữ cái + 7–8 số (VN: C1234567)
ID_NUMBER = re.compile(_BEFORE + r"(?:\d{12}|\d{9}|[A-Za-z]\d{7,8})" + _AFTER + _CURRENCY)


def _mask_phone(match: re.Match) -> str:
    text = match.group()
    # "03.12.2026 09…" có nhiều loại dấu ngăn: là ngày giờ, không phải số điện thoại
    separators = set(re.sub(r"[\d+]", "", text))
    return text if len(separators) > 1 else PHONE_MASK


def redact_pii(text: str) -> str:
    text = EMAIL.sub(EMAIL_MASK, text)
    text = PHONE_BRACKETS.sub(PHONE_MASK, text)
    text = PHONE.sub(_mask_phone, text)
    text = ID_SPACED.sub(ID_MASK, text)
    return ID_NUMBER.sub(ID_MASK, text)
