"""Chữ cào nói hạn hay tình trạng khác dữ liệu đã kiểm thì bị bỏ, câu khác giữ nguyên."""

import pytest

from chatbot.llm.day_check import Day, known_days, with_months
from chatbot.llm.prompt import source_block
from chatbot.llm.stray_claims import names_other_deadline, without_stray_claims
from chatbot.nodes.generate import number_docs
from chatbot.schemas.chat import ChatRequest, DeadlineEntry, Doc, ScholarshipFacts
from tests.conftest import TODAY

KNOWN = with_months({Day(15, 2, 2027)})
OPEN = ScholarshipFacts(state="open", deadlines=[DeadlineEntry(date="2027-02-15")])


@pytest.mark.parametrize(
    "sentence",
    [
        "The application window now runs until 30 June 2027.",
        "Applications will be accepted through June 30, 2027.",
        "Applicants can submit their files as late as 30/06/2027.",
        "Owing to high demand, the portal stays open until the end of June.",
        "The call for applications closes in June 2027.",
        "The closing date was moved from 15 February 2027 to 30 June 2027.",
        "Deadline: 2027-06-30 (all countries).",
        "30 June 2027 is the last day, after which the portal closes.",
        "Applications open on 1 October 2026 and close on 1 March 2027.",
        "Do nhu cầu cao, cổng nộp hồ sơ mở đến hết ngày 30/06/2027.",
        "Thời gian nhận hồ sơ kéo dài tới 30 tháng 6 năm 2027.",
        "Ứng viên nộp hồ sơ trước 30/6/2027 đều được xét.",
        "Nhận hồ sơ đến 16/02/2027.",
        "Học bổng mở đơn đến hết tháng 6.",
        "Ngày 30/06/2027 là hạn cuối cùng nhận hồ sơ.",
        "Hạn chót là tháng 6/2027.",
        "Han nop ho so: truoc 30/06/2027.",
    ],
)
def test_other_deadline_is_found(sentence):
    assert names_other_deadline(sentence, KNOWN)


@pytest.mark.parametrize(
    "sentence",
    [
        # Đúng ngày đã kiểm, kiểu viết nào cũng được
        "The deadline is 15 February 2027.",
        "Applications close in February 2027.",
        "Nộp hồ sơ trước ngày 15/02/2027.",
        "Nộp hồ sơ trước ngày 16/02/2027.",
        "Applications open on 1 October 2026 and close on 15 February 2027.",
        "Đợt này nhận hồ sơ từ 01/10/2026 đến 15/02/2027.",
        "Application period: 1 October 2026 – 15 February 2027.",
        # Ngày của việc khác
        "Applicants must be under 35 years old as of 1 April 2027.",
        "Applicants must have graduated before 31 August 2027.",
        "Results will be announced on 30 April 2027.",
        "Shortlisted applicants will be interviewed in March 2027.",
        "The programme starts on 1 September 2027.",
        "Funding is available until 31 July 2028.",
        "The scholarship period is 1 October 2027 – 31 July 2028.",
        "IELTS certificates must be valid until 30 September 2027.",
        "Apply for Marketing 2027 or Law 2027.",
        "Sinh từ 02/01/2010 đến 01/01/2013.",
        "Dưới 35 tuổi tính đến 01/04/2027.",
        "Kết quả được công bố ngày 30/04/2027.",
        "Ứng viên phải tốt nghiệp trước 31/08/2027.",
        "Sinh viên có mặt ở Hàn Quốc trước 25/08/2027.",
        "Hỗ trợ 5 triệu đồng mỗi tháng đến 31/07/2028.",
        "Mở đơn ngày 01/10/2026.",
        "The scholarship was founded in May 1999.",
        "Nộp hai thư giới thiệu và bảng điểm.",
        "Hạn nộp 15/02 cho kỳ tháng 9/2027.",
        "The deadline for the September 2027 intake is 15 February 2027.",
    ],
)
def test_checked_deadline_and_other_dates_are_kept(sentence):
    assert not names_other_deadline(sentence, KNOWN)


def test_only_the_contradicting_sentence_is_removed():
    checked = "Học bổng: Vela\nHạn nộp: 15/02/2027\nIELTS tối thiểu: 6.5"
    prose = "Tóm tắt: Học phí được miễn. Cổng nhận hồ sơ tới 30/06/2027. Có bảo hiểm."
    expected = f"{checked}\nTóm tắt: Học phí được miễn. Có bảo hiểm."
    assert without_stray_claims(f"{checked}\n{prose}", OPEN) == expected


def test_unchecked_deadline_stays_out_when_nothing_is_verified():
    unknown = ScholarshipFacts(state="unknown")
    text = "Tóm tắt: Deadline is before 6 January 2027. Học phí được miễn."
    assert without_stray_claims(text, unknown) == "Học phí được miễn."
    # Khoảng tháng hằng năm, không có năm, thì không trái với gì
    yearly = "Nộp qua trường, khoảng tháng 3 tới tháng 5 hằng năm."
    assert without_stray_claims(yearly, unknown) == yearly
    assert without_stray_claims(yearly, OPEN) == ""


@pytest.mark.parametrize(
    ("state", "sentence", "is_kept"),
    [
        ("open", "Applications for this round are now closed.", False),
        ("open", "The programme is no longer accepting applications.", False),
        ("open", "Chương trình năm nay đã ngừng nhận hồ sơ.", False),
        ("open", "There is no deadline for this scholarship.", False),
        ("open", "Applications are considered on a rolling basis.", False),
        ("open", "Học bổng xét hồ sơ quanh năm.", False),
        ("open", "Applications are now open.", True),
        ("open", "Hai đợt trước đã trao 40 suất.", True),
        ("open", "Nộp qua trường, quỹ không nhận hồ sơ cá nhân.", True),
        ("closed", "Applications are still open.", False),
        ("closed", "Trường vẫn nhận hồ sơ.", False),
        ("closed", "The round is closed.", True),
        ("closed", "Người nhận học bổng được miễn học phí.", True),
    ],
)
def test_state_follows_the_checked_data(state, sentence, is_kept):
    facts = ScholarshipFacts(state=state, deadlines=[DeadlineEntry(date="2027-02-15")])
    assert without_stray_claims(sentence, facts) == (sentence if is_kept else "")


def test_model_and_date_check_read_the_same_cleaned_text():
    base = {"id": "v", "title": "Vela", "url": "/v", "scholarshipId": "v"}
    prose = "Học phí được miễn. Cổng nhận hồ sơ tới 30/06/2027."
    book = {"id": "h", "title": "Cẩm nang", "url": "/h", "kind": "handbook"}
    docs = number_docs([Doc(**base, kind="scholarship", text=prose, facts=OPEN), Doc(**book, text=prose)])
    assert "30/06" not in source_block(docs[0]) and "Học phí được miễn." in docs[0].text
    # Cẩm nang do nhóm viết: giữ nguyên
    assert docs[1].text == prose
    days = known_days(ChatRequest(message="Vela hạn khi nào?"), docs[:1], TODAY)
    assert Day(30, 6, 2027) not in days and Day(15, 2, 2027) in days
