from app.reasons import build_reasons
from app.schemas import Item, Profile
from app.text import tokenize


def make_profile(**overrides) -> Profile:
    data = {
        "target": {"field": "data science"},
        "experience": "2 năm làm backend; phân tích dữ liệu y tế",
        "gpa4": 3.4,
        "certificates": [{"type": "ielts", "score": 7.0}],
    }
    data.update(overrides)
    return Profile.model_validate(data)


def make_item(text: str, **requirements) -> Item:
    payload = {"id": "i1", "contentHash": "h", "title": "t", "text": text, "requirements": requirements}
    return Item.model_validate(payload)


def reasons_for(profile: Profile, item: Item):
    return build_reasons(profile, item, tokenize(item.text))


def test_field_reason_when_target_field_appears():
    profile = make_profile(experience=None, certificates=[], gpa4=None)
    reasons = reasons_for(profile, make_item("master in data science"))
    expected = {"kind": "field", "text": "Hướng data science của bạn gần với nội dung học bổng"}
    assert [reason.model_dump() for reason in reasons] == [expected]


def test_experience_reason_quotes_best_segment():
    profile = make_profile(target={}, certificates=[], gpa4=None)
    reasons = reasons_for(profile, make_item("backend engineering"))
    assert [reason.text for reason in reasons] == ['Kinh nghiệm "2 năm làm backend" liên quan tới học bổng']


def test_experience_quote_is_capped():
    profile = make_profile(target={}, certificates=[], gpa4=None, experience="backend " * 20)
    reasons = reasons_for(profile, make_item("backend"))
    quote = reasons[0].text.split('"')[1]
    assert len(quote) == 60


def test_requirement_reasons_when_met():
    profile = make_profile(target={}, experience=None)
    reasons = reasons_for(profile, make_item("x", minIelts=6.5, minGpa4=3.2))
    assert [reason.text for reason in reasons] == [
        "IELTS 7.0 của bạn đạt yêu cầu 6.5",
        "GPA 3.4 của bạn đạt yêu cầu 3.2",
    ]


def test_no_requirement_reason_when_below():
    profile = make_profile(target={}, experience=None)
    assert reasons_for(profile, make_item("x", minIelts=7.5)) == []


def test_at_most_three_reasons_in_priority_order():
    profile = make_profile()
    reasons = reasons_for(profile, make_item("data science backend", minIelts=6.5, minGpa4=3.2))
    assert [reason.kind for reason in reasons] == ["field", "experience", "requirement"]
    assert reasons[2].text.startswith("IELTS")
