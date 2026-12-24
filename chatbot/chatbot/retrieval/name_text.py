"""Tách chữ để so tên: dùng chung cho câu hỏi và tiêu đề."""

import re
import unicodedata

WORD = re.compile(r"[^\W_]+")


def plain(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(char for char in text if unicodedata.category(char) != "Mn")


def words(text: str) -> list[str]:
    # Bỏ sở hữu cách trước khi tách: "Master's" không để lại chữ "s"
    return WORD.findall(re.sub(r"['’]s\b", "", unicodedata.normalize("NFC", text)))
