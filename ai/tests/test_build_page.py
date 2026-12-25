import json

from experiments.build_page import build_page, leaked_words, pooled
from experiments.report import build_report

PROFILE = {
    "id": "p01", "field": "law & art", "targetDegree": "Master", "targetCountry": None, "gpa": 3.0,
    "gpaScale": 4, "certificates": [],
}  # fmt: skip
TOP5 = {
    "mock": {"p01": ["a", "b"]},
    "tfidf": {"p01": ["b", "c"]},
    "embed": {"p01": []},
    "rules": {"p01": ["a"]},
}


def card(key: str, **changes) -> dict:
    base = {
        "id": key, "title": f"Award {key}", "country": "Germany", "degree": "Master, PhD",
        "deadlineText": "còn nhận hồ sơ", "sourceUrl": "https://example.org/?a=1&b=2", "summary": "",
    }  # fmt: skip
    return base | changes


def build(**changes) -> str:
    cards = {key: card(key, **changes) for key in "abc"}
    return build_page([PROFILE], TOP5, cards, "v1")[0]


def test_page_pools_without_duplicates_or_answers():
    page = build()
    assert page.count("<fieldset>") == 3 and page.count('type="radio"') == 6
    assert "checked>" not in page and " checked " not in page
    assert "Đã chọn 0/3" in page and "Thạc sĩ, Tiến sĩ" in page
    assert leaked_words(page) == []
    assert "{{" not in page


def test_leak_check_matches_whole_words():
    assert leaked_words(build(title="Master on Embedded Systems")) == []
    assert leaked_words(build(title="Embed 1, phương án 2")) == ["embed", "phương án"]


def test_order_does_not_depend_on_method_order():
    assert pooled(TOP5, "p01") == pooled(dict(reversed(TOP5.items())), "p01")


def test_web_text_is_escaped_and_not_expanded():
    page = build(title='<script>alert(1)</script>"', summary="<img src=x onerror=1> {{script}}")
    assert "<script>alert" not in page and "<img" not in page
    assert page.count("<script>") == 1
    assert "{{script}}" in page
    assert "?a=1&amp;b=2" in page


def test_exported_labels_fit_the_report():
    labels = json.loads('{"p01": {"a": true, "b": false, "c": true}}')
    assert build_report(TOP5, labels)["precision"]["tfidf"]["p01"] == 0.2
