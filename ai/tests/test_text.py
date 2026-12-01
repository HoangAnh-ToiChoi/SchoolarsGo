from app.text import tokenize


def test_tokenize_keeps_vietnamese_words():
    assert tokenize("Dữ liệu Y tế") == {"dữ", "liệu", "y", "tế"}


def test_tokenize_drops_punctuation():
    assert tokenize("data·science, AI!") == {"data", "science", "ai"}
