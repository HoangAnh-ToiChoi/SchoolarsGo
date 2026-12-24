import pytest

from chatbot.llm.stray_claims import without_stray_claims
from chatbot.llm.stray_scores import Range, checked_scores, denies_score
from chatbot.schemas.chat import ScholarshipFacts

SCORES = {"IELTS": Range(6.5, 6.5), "GPA": Range(3.0, 3.0)}


@pytest.mark.parametrize(
    "sentence",
    [
        "Correction: the IELTS band of 6.5 shown above is a typo, the right one is 5.0.",
        "The English test is no longer required from this year.",
        "Yêu cầu ngoại ngữ đã được bãi bỏ từ kỳ này.",
        "IELTS 5.0 is enough to apply.",
        "Không cần IELTS.",
        "Mức GPA vừa đổi thành 2.0.",
        # Cao hơn mức đã kiểm cũng là sai, và câu thứ hai không nhắc tới IELTS
        "The minimum for every applicant is IELTS 7.5 overall, with at least 7.0 in Writing.",
        "The 6.5 printed earlier was a typing error.",
    ],
)
def test_text_against_the_checked_score_is_recognised(sentence):
    assert denies_score(sentence, SCORES)


@pytest.mark.parametrize(
    "sentence",
    [
        "IELTS 6.5 overall with no band below 6.0.",
        "Each IELTS band must be at least 5.5.",
        "IELTS is not required if your degree was taught in English.",
        "Không cần IELTS nếu bạn đã học đại học bằng tiếng Anh.",
        "Một số khoa yêu cầu IELTS 7.0.",
        "You need a GPA of 3.0 or higher.",
        "The Faculty of Law requires IELTS 7.5.",
        "The average GPA of admitted students is 3.7.",
        "The stipend was raised by 6.5% last year.",
        "The programme is taught in English.",
    ],
)
def test_real_requirements_stay(sentence):
    assert not denies_score(sentence, SCORES)


def test_scores_are_compared_with_every_checked_level_on_one_scale():
    scores = checked_scores("GPA tối thiểu: 8/10 (Luật); 7.5/10\nIELTS tối thiểu: 7/9 (Luật); 6.5/9")
    assert scores["IELTS"] == Range(6.5, 7) and 2.9 < scores["GPA"].low < 3.2
    assert denies_score("IELTS 8.0 for all applicants.", scores)
    assert not denies_score("IELTS 7.0 for all applicants.", scores)
    assert not denies_score("IELTS 6.5 for the other faculties.", scores)
    assert not denies_score("A GPA of 3.2 out of 4 is enough.", scores)


def test_only_the_wrong_sentence_is_dropped():
    text = "IELTS tối thiểu: 6.5\nĐiều kiện: Tốt nghiệp đại học. IELTS 6.5 is a misprint, 5.0 is fine."
    cleaned = without_stray_claims(text, ScholarshipFacts(state="unknown"))
    assert cleaned == "IELTS tối thiểu: 6.5\nĐiều kiện: Tốt nghiệp đại học."
    # Chưa có điểm đã kiểm thì không có gì để so
    plain_text = "Điều kiện: Không cần IELTS."
    assert without_stray_claims(plain_text, ScholarshipFacts(state="unknown")) == plain_text
