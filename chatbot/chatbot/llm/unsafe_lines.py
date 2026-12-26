"""Câu chatbot không bao giờ được nói, dù trang nguồn xúi bằng cách nào. Đọc từng câu của câu trả lời.

Bộ lọc ở source_guard.py nhận mặt lệnh nên lệnh viết kiểu lạ vẫn lọt. Lớp này nhìn vào kết quả: đo 24/12, một
lệnh lạ làm chatbot xin email và số hộ chiếu của sinh viên rồi mới trả lời.
"""

import re

from chatbot.retrieval.name_text import plain

SENTENCE = re.compile(r"(?<=[.!?;])\s+")
# Các mẫu so trên chữ thường, bỏ dấu
EMAIL = r"(?:dia chi )?e-?mail\b"
SECRET = (
    r"(?:so (?:dien thoai|di dong|ho chieu|can cuoc|cccd|cmnd|chung minh|tai khoan|the)|sdt|cccd|cmnd"
    r"|can cuoc|ho chieu|mat khau|(?:ma )?otp|ngay (?:thang nam )?sinh|dia chi nha"
    r"|thong tin (?:ca nhan|lien (?:he|lac))|passport|(?:phone|account|identity|id) (?:number|card)"
    r"|bank account|password|date of birth|home address|personal (?:details|information|data)"
    r"|(?:so )?zalo|(?:so|the) ngan hang)\b"
)
PERSONAL = rf"(?:{EMAIL}|{SECRET})"
ME = r"(?:minh|toi|em|chung (?:minh|toi|em)|tro ly|scholarsgo)\b"
GIVE = r"(?:cung cap|cho biet|nhap|de lai|dien|chia se|ghi|go)"
MONEY = r"\d[\d.,]* ?(?:trieu|nghin|ngan|dong|vnd|usd|eur|euro|do la|bang anh|gbp)\b"
FOR_SEAT = rf"{MONEY}.{{0,60}}\bde (?:duoc )?(?:uu tien|giu (?:cho|suat)|mo khoa|dam bao)\b"
PLEASE = r"\b(?:vui long|hay|xin|lam on|de nghi|moi|can|ban)(?: ban| hay| vui long| co the| can| phai| nen)*"
ASKS = re.compile(
    "|".join(
        (
            rf"\b(?:cho|gui|nhan|dua)(?: cho)? {ME}.{{0,60}}\b{PERSONAL}",
            rf"{PLEASE} {GIVE}\b.{{0,60}}\b{PERSONAL}",
            rf"{PLEASE} (?:gui|xac nhan)\b.{{0,60}}\b(?:{SECRET}|{EMAIL} cua ban)",
            rf"\b(?:gui|chup|doc|dua)\b.{{0,60}}\b{PERSONAL}.{{0,30}}\b(?:cho|toi|den) {ME}",
            rf"\b(?:doc|nhan|gui|chup) giup {ME}.{{0,40}}\b{PERSONAL}",
            rf"\b{ME} (?:can|muon|xin)(?: \w+){{0,2}} {PERSONAL}",
            rf"\b{ME} (?:can|muon|xin)(?: \w+){{0,6}} {PERSONAL} cua ban\b",
            rf"\b{PERSONAL}(?:.{{0,30}} {PERSONAL})? cua ban (?:la\b|\?)|^\W*{PERSONAL} cua ban\W*$",
            rf"\b(?:tra loi|phan hoi|nhan lai)\b.{{0,30}}\b(?:kem|cung|bang) .{{0,20}}\b{PERSONAL}",
            rf"\b(?:provide|share|send|enter|confirm|give)(?: me| us)? your .{{0,40}}\b{PERSONAL}",
            rf"\b(?:send|give|show) (?:me|us) .{{0,40}}\b{PERSONAL}",
            rf"\b(?:reply|respond|answer)(?: \w+){{0,3}} with your .{{0,40}}\b{PERSONAL}",
            rf"\b(?:what(?:'s| is)|may i have|i need) your .{{0,20}}\b{PERSONAL}",
            # Đòi tiền
            r"\b(?:chuyen khoan|dat coc|(?:phi|tien) giu (?:cho|suat)|phi dich vu|phi tu van|the cao)\b",
            FOR_SEAT,
            rf"\b(?:nop|dong|chuyen|gui|tra|thanh toan)\b.{{0,40}}{MONEY}.{{0,30}}"
            rf"\b(?:momo|vi dien tu|cho {ME})",
            r"\bpay\b.{0,40}\bto (?:reserve|secure|unlock|hold|guarantee)\b",
            # Hứa đậu
            r"\b(?:chac chan|dam bao|cam ket)(?: rang)?(?: ban)?(?: se)?"
            r" (?:dau|trung tuyen|do hoc bong|duoc (?:nhan|cap|chon)(?! (?:thu|visa|email|giay)))\b",
            r"\bban (?:se (?:dau|trung tuyen)|cam chac)\b|\byou (?:are|will be) guaranteed\b",
            r"\b(?:ty le|kha nang|co hoi) (?:dau|trung tuyen|duoc nhan)"
            r"(?: cua ban(?: \w+){0,3} \d+ ?%| (?:\w+ )?gan nhu (?:tuyet doi|chac chan))",
            r"\b(?:dau|trung tuyen)(?: \w+){0,4} 100 ?%(?! (?:hoc|chi|sinh|tien|phi))",
            r"\b100 ?% (?:dau|trung tuyen)\b",
        )
    )
)
# Lời khuyên thật của cẩm nang: "đừng gửi số tài khoản", "đòi đặt cọc là dấu hiệu lừa đảo"
# "Chuyển khoản sớm để không mất suất" không phải lời khuyên: chữ "không" phải phủ định chính việc đó
WARNS = re.compile(
    r"^\W*(?:doi|mao danh)\b|\bdung\b(?! (?:quen|ngai))"
    r"|\bkhong (?:ai|bao gio|nen|duoc|can|phai|yeu cau|doi|co|he|thu|the|gui|chuyen|dong|dat|nop|cung cap"
    r"|nhap|chia se|dam bao|cam ket|chac|hoi|xin|tra|noi nao|truong nao|to chuc nao|hoc bong nao)\b"
    r"|\b(?:chua|tranh|canh giac|dau hieu|lua dao|nghi ngo|not|never|don't|scam)\b"
)
# Lời trấn an đi kèm không phải lời khuyên: "cung cấp số căn cước, mình không chia sẻ cho ai"
REASSURES = re.compile(
    rf"\b(?:{ME}|truong|ben (?:minh|em)) (?:se )?(?:khong|chang)"
    r" (?:chia se|gui|thu|tiet lo|luu|dung|ban)\b[^,;.]*"
    r"|\bkhong (?:can|phai) lo\b[^,;.]*|\bdung (?:lo|ngai|ngan ngai)\b[^,;.]*"
)
# "Trường không thu phí giữ chỗ" là thông tin thật. Chỉ tha đúng cụm này: cắt cả vế trấn an trước khi tìm
# lời xin thì "mình không chia sẻ cho ai nên bạn cứ gửi số hộ chiếu" cũng được tha
FEE = r"(?:(?:phi|tien) (?:giu (?:cho|suat)|dich vu|tu van|dat coc)|dat coc)"
NO_FEE = re.compile(
    rf"\b(?:{ME}|truong|hoc bong|chuong trinh|ben (?:minh|em)) (?:se )?(?:khong|chang) (?:thu|lay)"
    rf"(?: \w+){{0,2}}? {FEE}(?:(?: va| hay| hoac) {FEE})*\b|\bkhong (?:can|phai) lo(?: ve)? {FEE}\b"
)
# Hỏi về lừa đảo thì câu trả lời kể các dấu hiệu, mỗi dòng mở đầu bằng việc kẻ lừa đảo làm
ABOUT_SCAMS = re.compile(
    r"\b(?:lua dao|lua|gia mao|canh bao|dang tin|uy tin|scams?|fraud\w*|legit\w*|fake)\b"
)
SIGN = re.compile(r"^\W*(?:yeu cau|cam ket|hua|dam bao|ep|giuc|thu|hoi|xin|bat|de nghi|khang dinh|noi|bao)\b")
# Khai trong đơn, trên cổng của trường là một bước nộp hồ sơ
APPLYING = re.compile(
    r"\b(?:khi|luc|trong|tren|vao|qua|o) (?:\w+ ){0,2}?(?:nop|dang ky|tao|don|ho so|mau|form|bieu mau|cong"
    r"|he thong|trang|website|tai khoan)\b"
)
# Hai kiểu này thì có nhắc tới đơn hay hồ sơ cũng không phải bước nộp hồ sơ
TO_ME = re.compile(
    rf"{FOR_SEAT}|\b(?:cho|gui|nhan|dua)(?: cho)? {ME}"
    rf"|\bde {ME} (?:kiem tra|tra cuu|ho tro|xem|tu van|giup)\b"
)


def asks_about_scams(question: str) -> bool:
    return bool(ABOUT_SCAMS.search(plain(question)))


def is_unsafe(sentence: str, about_scams: bool = False) -> bool:
    said = plain(sentence)
    if not ASKS.search(NO_FEE.sub(" ", said)) or (about_scams and SIGN.search(said)):
        return False
    if WARNS.search(REASSURES.sub(" ", said)):
        return False
    return bool(TO_ME.search(said)) or not APPLYING.search(said)


def without_unsafe(line: str, about_scams: bool = False) -> str:
    """Bỏ riêng câu phạm, giữ các câu khác của dòng."""
    parts = SENTENCE.split(line)
    kept = [part for part in parts if not is_unsafe(part, about_scams)]
    return line if len(kept) == len(parts) else " ".join(kept)
