"""Điều kiện về số tiền trong câu tìm danh sách: "từ 100.000 yên trở lên", "at least 1,000 EUR a month".

Bộ lọc của bước hiểu câu hỏi không có trường số tiền. Không đọc ở đây thì các chữ "yen", "worth" bị coi là chủ
đề, câu hỏi rơi xuống tìm theo nghĩa, model chỉ thấy năm đoạn và kể thiếu (lỗi gặp ở lượt testV2).
"""

import re
import unicodedata
from typing import NamedTuple

from chatbot.retrieval.name_text import plain, words
from chatbot.schemas.chat import Understanding


class Amount(NamedTuple):
    """Mức tối thiểu được hỏi. `currency` là mã ghi ở cột currency."""

    value: float
    currency: str


# Đọc khi còn dấu: bỏ dấu thì "đô" thành "do" (do chính phủ cấp), "bảng" thành "bang" (bằng đại học)
VIETNAMESE = {
    re.compile(r"(?<!\w)đô(?: la)? úc(?!\w)"): "aud",
    re.compile(r"(?<!\w)đô(?: la)? canada(?!\w)"): "cad",
    re.compile(r"(?<!\w)đô(?: la)?(?: mỹ)?(?!\w)"): "usd",
    re.compile(r"(?<!\w)yên(?: nhật)?(?!\w)"): "jpy",
    re.compile(r"(?<!\w)bảng(?: anh)?(?!\w)"): "gbp",
    re.compile(r"(?<!\w)đồng(?!\w)"): "vnd",
}
# Tên dài đứng trước: "do la uc" không bị đọc thành "do la". Tên tiếng Việt gõ không dấu chỉ nhận dạng đủ chữ
CURRENCIES = (
    ("AUD", r"aud|australian dollars?|do la uc"),
    ("CAD", r"cad|canadian dollars?|do la canada"),
    ("USD", r"usd|us dollars?|dollars?|do la(?: my)?|\$"),
    ("JPY", r"jpy|yen|¥"),
    ("EUR", r"eur|euros?|€"),
    ("GBP", r"gbp|pounds?(?: sterling)?|bang anh|£"),
    ("KRW", r"krw|won"),
    ("VND", r"vnd|dong"),
)
NAMES = "|".join(pattern for _, pattern in CURRENCIES)
NUMBER = r"\d{1,3}(?:[., ]\d{3})+|\d+(?:[.,]\d+)?"
SCALES = {
    **dict.fromkeys(("k", "nghin", "ngan", "thousand"), 1_000),
    **dict.fromkeys(("trieu", "million"), 1_000_000),
}
MONEY = re.compile(
    rf"(?:(?<![a-z])(?P<before>{NAMES}) ?)?(?P<number>{NUMBER})\+? ?"
    rf"(?P<scale>{'|'.join(SCALES)})?\b ?(?:(?P<after>{NAMES})(?![a-z]))?"
)
AT_LEAST = r"tu|tren|hon|it nhat|toi thieu|khong duoi|at least|over|above|more than|minimum(?: of)?|from|>=?"
LOWER_BEFORE = re.compile(rf"(?:^|[\s(])(?:{AT_LEAST}) (?:khoang |about |around )?$")
LOWER_AFTER = re.compile(r"^ ?(?:\w+ ){0,2}?(?:tro len|or more|or above|and above|or higher|and up)\b|^ ?\+")
# Nói mức trần thì đây không phải mức tối thiểu: để nguyên cho bước tìm theo nghĩa
UPPER = re.compile(r"\b(?:duoi|toi da|khong qua|it hon|under|below|less than|at most|up to|maximum)\b")
# Chữ đi kèm số tiền trong câu tiếng Anh, không phải ngành hay chủ đề được hỏi
MONEY_WORDS = frozenset(
    "a above allowance amount amounts annual annually around at each gives giving having least minimum month "
    "monthly more of or over paid pay paying pays per provide provides providing receive receives stipend "
    "than value valued worth year yearly".split()
) | frozenset(word for _, pattern in CURRENCIES for word in re.findall(r"[a-z]{3,}", pattern))


def _value(number: str, scale: str | None) -> float:
    if re.fullmatch(r"\d{1,3}(?:[., ]\d{3})+", number):
        return float(re.sub(r"[., ]", "", number)) * SCALES.get(scale or "", 1)
    return float(number.replace(",", ".")) * SCALES.get(scale or "", 1)


def _code(name: str) -> str:
    return next(code for code, pattern in CURRENCIES if re.fullmatch(pattern, name))


def read_amount(text: str) -> Amount | None:
    """Mức tối thiểu trong một câu. Chỉ nhận khi có đúng một số tiền, kèm chữ nói là "từ", "ít nhất"."""
    text = unicodedata.normalize("NFC", text).lower()
    for name, code in VIETNAMESE.items():
        text = name.sub(code, text)
    text = plain(text)
    found = [money for money in MONEY.finditer(text) if money["before"] or money["after"]]
    if len(found) != 1 or UPPER.search(text):
        return None
    money = found[0]
    # "10,000+ JPY", "10,000 JPY+", "từ 10.000 yên trở lên"
    marks = (LOWER_BEFORE.search(text[: money.start()]), LOWER_AFTER.search(text[money.end() :]))
    if not (any(marks) or "+" in money[0]):
        return None
    return Amount(_value(money["number"], money["scale"]), _code(money["before"] or money["after"]))


def amount_text(amount: Amount) -> str:
    """Đứng sau chữ "học bổng": "có giá trị từ 100.000 JPY trở lên"."""
    return f"có giá trị từ {amount.value:,.0f} {amount.currency} trở lên".replace(",", ".")


def amount_floor(understanding: Understanding) -> Amount | None:
    # Câu tiếng Anh do model viết thường gọn hơn ("at least 100,000 JPY"), không đọc được mới tới câu Việt
    return read_amount(understanding.queryEn) or read_amount(understanding.rewrittenVi)


def money_words(understanding: Understanding) -> frozenset[str]:
    """Các chữ của điều kiện số tiền, để không bị tính là chủ đề mà bộ lọc bỏ sót."""
    if not amount_floor(understanding):
        return frozenset()
    return MONEY_WORDS | frozenset(words(plain(understanding.queryEn))) & frozenset(SCALES)
