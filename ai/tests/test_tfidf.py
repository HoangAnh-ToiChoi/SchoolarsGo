import unicodedata

import pytest

from app.rankers.tfidf import TfidfRanker, roots
from app.schemas import Item, Profile, RankRequest


def rank(texts: list[str], **profile):
    items = [Item(id=str(n), contentHash=str(n), title=text, text=text) for n, text in enumerate(texts)]
    return TfidfRanker().rank(RankRequest(profile=Profile(**profile), items=items)).results


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Life Sciences", ["life", "science"]),
        ("Studies", ["study"]),
        ("business analysis campus", ["business", "analysis", "campus"]),
        ("AIDS us", ["aid", "us"]),
        ("Khoa học", ["khoa", "học"]),
    ],
)
def test_roots(text, expected):
    assert roots(text) == expected


def test_decomposed_vietnamese_is_the_same_word():
    text = "khoa học dữ liệu"
    assert roots(unicodedata.normalize("NFD", text)) == roots(text)


def test_rare_word_counts_more_than_common_word():
    results = rank(["Master Scholarship", "Law Fellowship"], target={"field": "master law"})
    assert [result.id for result in results] == ["1", "0"]


def test_target_field_counts_more_than_current_field():
    results = rank(["Physics", "Law"], current={"field": "physics"}, target={"field": "law"})
    assert [result.id for result in results] == ["1", "0"]


def test_same_text_scores_one_and_strange_text_scores_zero():
    results = rank(["public health", "fine arts"], target={"field": "public health"})
    assert [result.score for result in results] == [1.0, 0.0]


def test_empty_profile_scores_zero():
    assert [result.score for result in rank(["Law"])] == [0.0]


def test_reason_needs_a_meaningful_shared_word():
    plural, common = rank(
        ["Life Science Award", "Master of Arts"], target={"field": "master of life sciences"}
    )
    assert [reason.kind for reason in plural.reasons] == ["field"]
    assert common.reasons == []
