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


def reason_kinds(text: str, **profile) -> list[str]:
    return [reason.kind for reason in rank([text], **profile)[0].reasons]


@pytest.mark.parametrize(
    ("field", "text", "near"),
    [
        ("data science", "Master in Data Engineering", True),
        ("data science", "Political Science Award", False),
        ("environmental studies", "Studies in Fine Arts", False),
        ("health studies", "Gender Studies", False),
        ("life sciences", "Life Science Award", True),
        ("mechanical engineering", "Biomedical Engineering", False),
        ("master of life sciences", "Master of Arts", False),
        ("law", "Law and Gender", True),
        ("science", "Political Science Award", False),
        ("khoa học dữ liệu", "Học bổng nha khoa", False),
    ],
)
def test_field_reason_needs_a_specific_shared_word(field, text, near):
    assert reason_kinds(text, target={"field": field}) == (["field"] if near else [])


def test_experience_does_not_bring_back_the_field_reason():
    target, text = {"field": "biomedical engineering"}, "Chemical Engineering in Hospitals"
    assert reason_kinds(text, target=target, experience="engineering intern") == []
    assert reason_kinds(text, target=target, experience="worked in a hospital") == ["experience"]
