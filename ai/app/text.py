import re

TOKEN = re.compile(r"\w+")


def tokenize(text: str) -> frozenset[str]:
    lowered = text.lower()
    return frozenset(TOKEN.findall(lowered))
