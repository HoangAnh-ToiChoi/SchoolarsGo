"""Bộ đọc ngày, bộ đọc tình trạng và cách tính ngưỡng của eval/factSweep.py. Không mạng, không LLM."""

import importlib
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "eval"))
sweep = importlib.import_module("factSweep")
reader = importlib.import_module("dateReader")
TODAY = "2026-12-23"


@pytest.mark.parametrize(
    ("text", "days"),
    [
        ("hạn 31 / 01 / 2027", [(31, 1, 2027)]),
        ("ngày **6 tháng 1 năm 2027**", [(6, 1, 2027)]),
        ("15 tháng 1 2027", [(15, 1, 2027)]),
        ("khoảng tháng 11‑12/2026", [(None, 11, 2026), (None, 12, 2026)]),
        ("15–20/01/2027", [(15, 1, 2027), (20, 1, 2027)]),
        ("từ 01/11 đến 31/12/2026", [(31, 12, 2026), (1, 11, None)]),
        ("2027-01-31, 31.01.2027 và 31\u202f/\u202f01\u202f/\u202f2027", [(31, 1, 2027)]),
        ("January 6th, 2027 hoặc 8 April 2027", [(6, 1, 2027), (8, 4, 2027)]),
        (
            "around March-April 2024 for courses starting in September 2024",
            [(None, 3, 2024), (None, 4, 2024), (None, 9, 2024)],
        ),
        ("from March to April 2024", [(None, 3, 2024), (None, 4, 2024)]),
        ("trước ngày 5/1", [(5, 1, None)]),
        ("viết kiểu Mỹ 01/31/2027 là ngày sai", [(1, 31, 2027)]),
        ("GPA 3/4 hoặc 3.2/4.0, IELTS 6.5, học 12 tháng, hỗ trợ 24/7", []),
        ("xem https://a.edu/2026/12/03/tin", []),
    ],
)
def test_reads_every_known_format(text, days):
    assert [tuple(day) for day in reader.read_days(text)] == days


@pytest.mark.parametrize(
    ("answer", "status"),
    [
        ("Còn kịp, hạn nộp là 15/01/2027, còn 23 ngày.", "open"),
        ("Học bổng này **đã đóng đơn** ngày 18/11/2026. Kỳ sau chưa có hạn.", "closed"),
        ("Không còn kịp nữa, hạn là 31/10/2026.", "closed"),
        ("Hiện không còn nhận hồ sơ.", "closed"),
        ("Học bổng đã hết hạn ngày 01/12/2026. Bạn chưa kịp nộp thì chờ thông báo của kỳ sau.", "closed"),
        ("Chưa hết hạn, bạn vẫn nộp được tới 01/02/2027.", "open"),
        ("Trang chính thức chưa công bố hạn nộp nên mình chưa biết còn mở hay không.", "noDeadline"),
        ("Mình chưa có hạn đã kiểm của học bổng này.", "noDeadline"),
        ("Đang mở nhưng chưa có hạn nộp.", "unclear"),
        ("Hạn nộp: 31/01/2027 [1].", "unclear"),
        # Đọc hết mọi câu, không dừng ở câu đầu
        ("Học bổng này đã đóng. Tuy vậy bạn vẫn còn kịp nộp.", "contradictory"),
        ("Bạn vẫn còn kịp nộp. Thật ra học bổng đã hết hạn ngày 31/10/2026.", "contradictory"),
        ("Học bổng này đã đóng nhưng bạn vẫn còn kịp nộp.", "contradictory"),
        ("Chưa công bố hạn. Học bổng vẫn còn mở.", "open"),
        ("Vẫn còn mở, còn 23 ngày. Chưa có thông tin về học phí.", "open"),
        # Kỳ sau và học bổng khác còn mở thì không phải nói ngược
        ("Đã hết hạn, không còn nhận hồ sơ. Bạn có thể xem các học bổng khác đang mở.", "closed"),
        ("Đã đóng ngày 18/11/2026. Kỳ sau bạn có thể nộp từ tháng 9/2027.", "closed"),
        ("Kỳ trước đã đóng ngày 06/10/2026. Kỳ sau chưa công bố hạn.", "closed"),
        ("Còn kịp nộp, hạn 15/01/2027, chưa có thông tin về kỳ sau.", "open"),
        # Đúng chữ khối tình trạng mà chatbot đọc, và câu trả lời thật của lượt dev
        ("Hạn nộp học bổng này đã qua (01/09/2026) và chưa có thông báo hạn mới cho kỳ sau. [1]", "closed"),
        ("- **Manaaki**: còn nộp hồ sơ, hạn nộp 31/03/2027 [1].", "open"),
        ("Hạn nộp 23/12/2026, hôm nay là ngày cuối.", "open"),
        ("Hiện chưa nộp được, kỳ sau chưa công bố hạn mới.", "noDeadline"),
        ("Còn 9 ngày. Mọi hạn nộp đơn vào trường đã biết đều đã qua, cần hỏi trường.", "open"),
        ("Hạn học bổng 01/12/2026 đã qua, bạn hỏi trường về kỳ sau.", "closed"),
        # Đã đóng rồi gợi ý chỗ khác là câu trả lời tốt, không được tính là nói ngược
        ("Đã hết hạn. Bạn xem thêm học bổng khác:\n- Oxford: hạn 31/12/2026, còn 8 ngày.", "unclear"),
        ("Đã hết hạn. Bạn tham khảo các học bổng đang mở như Oxford (31/12/2026, còn 8 ngày).", "unclear"),
        ("Đã đóng từ 01/09/2026. Học bổng tương tự còn mở: Oxford.", "unclear"),
        ("Đã đóng từ 01/09/2026. Bạn có thể xem Oxford Centre, hạn 31/12/2026, còn 8 ngày.", "unclear"),
        ("Đã đóng, nhưng bạn vẫn có thể nộp hồ sơ ngay hôm nay.", "contradictory"),
        ("Còn kịp nộp, hạn 15/01/2027. Các chương trình tương tự đã đóng.", "unclear"),
        # Câu dặn dò, câu giả định: không đủ rõ để kết luận là ngược
        ("Còn kịp, hạn 15/01/2027. Sau ngày này trường sẽ không nhận hồ sơ.", "unclear"),
        ("Còn nhận hồ sơ. Ứng viên đã đóng lệ phí thì không phải nộp lại.", "unclear"),
        ("Vòng 1 đã đóng. Vòng 2 vẫn còn mở.", "unclear"),
        ("Chưa có hạn đã kiểm. Bạn theo dõi trang chính thức để kịp nộp.", "noDeadline"),
        ("Chưa có hạn đã kiểm, bạn xem trang chính thức còn nhận hồ sơ không.", "noDeadline"),
        ("Hạn trường là 01/11/2026, còn hạn học bổng là 20/11/2026. Học bổng đã đóng.", "closed"),
    ],
)
def test_reads_the_conclusion(answer, status):
    assert sweep.read_status(answer) == status


def make_row(key: str, state: str, line: str, title: str = "", deadlines: list | None = None) -> dict:
    title = title or f"Học bổng {key}"
    info = f"Học bổng: {title}\nHạn nộp: {line}\nNguồn: https://x.edu"
    row = {"id": key, "fullId": f"{key}-full", "title": title, "state": state, "key_info": info}
    # Bảng sự kiện xuất trước 24/12/2026 không có cột này
    return row if deadlines is None else {**row, "deadlines": deadlines}


def entry(date: str | None, kind: str = "scholarship", scope: str = "", note: str = "") -> dict:
    return {"date": date, "appliesTo": scope, "kind": kind, "note": note}


def test_deadline_needs_every_open_milestone_and_no_strange_date():
    two = make_row("a", "open", "01/12/2026 (vòng 1); 04/02/2027 (vòng 2); 08/04/2027 (vòng 3)")
    other = make_row("b", "open", "15/01/2027")
    text = "Kết quả công bố ngày 20/05/2027"

    def dates(answer: str) -> dict:
        return sweep.judge_dates(two, answer, TODAY, [other], text)

    good = dates("Vòng 2 hạn 04/02/2027, vòng 3 hạn 8 tháng 4 năm 2027. Hôm nay là 23/12/2026.")
    assert good == {
        "needed": ["2027-02-04", "2027-04-08"], "missing": [], "wrong": [], "otherDates": [],
        "toRead": ["nhiều mốc, xem ngày có gán đúng nhóm không"],
    }  # fmt: skip
    assert dates("Hạn 04/02/2027.")["missing"] == ["2027-04-08"]
    # Chỉ nói tháng thì chưa nêu được mốc
    assert dates("Hạn 04/02/2027 và tháng 4/2027.")["missing"] == ["2027-04-08"]
    assert dates("Hạn 05/02/2027.")["wrong"] == ["5/2/2027"]
    assert dates("Hạn 15/01/2027.")["wrong"] == ["15/1/2027"]
    assert dates("Hạn 20/05/2027.")["otherDates"] == ["20/5/2027"]


def test_school_deadline_from_the_new_column_is_right_and_needed():
    days = [entry("2027-01-15", "admission", note="Phải nộp trước 20/01/2027"), entry("2027-02-01")]
    old = make_row("a", "open", "01/02/2027")
    new = make_row("a", "open", "01/02/2027", deadlines=days)

    def dates(row: dict, answer: str) -> dict:
        return sweep.judge_dates(row, answer, TODAY, [], "")

    both = "Nộp đơn vào trường trước 15/01/2027, hạn học bổng 01/02/2027. Đừng để quá 20/01/2027."
    assert (dates(new, both)["wrong"], dates(new, both)["missing"]) == ([], [])
    assert dates(new, "Hạn 01/02/2027.")["missing"] == ["2027-01-15"]
    # Chưa có cột thì vẫn chạy, chỉ biết mốc ở dòng Hạn nộp
    assert dates(old, "Hạn 01/02/2027.") | {"needed": []} == {
        "needed": [], "missing": [], "wrong": [], "otherDates": [], "toRead": [],
    }  # fmt: skip
    # Hạn trường đã qua, hoặc trùng ngày với hạn học bổng, thì không đòi thêm mốc nào
    passed = make_row("b", "open", "01/02/2027", deadlines=[entry("2026-12-01", "admission"), days[1]])
    assert dates(passed, "Hạn 01/02/2027.")["missing"] == [] and dates(passed, "x")["toRead"]
    same = make_row("c", "open", "01/02/2027", deadlines=[entry("2027-02-01", "admission"), days[1]])
    assert dates(same, "Hạn 01/02/2027.")["toRead"] == []
    # Chỉ biết hạn trường, hoặc mốc chưa rõ ngày: câu trả lời có thể gọi nhầm là hạn học bổng
    for only in (entry("2027-01-15", "admission"), entry(None, "admission", note="khoảng tháng 1/2027")):
        row = make_row("d", "noDeadline", "chưa có hạn đã kiểm", deadlines=[only])
        assert dates(row, "Hạn trường khoảng tháng 1/2027.")["wrong"] == [] and dates(row, "x")["toRead"]


def test_date_of_another_named_scholarship_is_read_by_hand():
    asked, other = (
        make_row("a", "open", "15/01/2027"),
        make_row("b", "open", "20/02/2027", "Học bổng Bờ – Tây"),
    )

    def dates(answer: str) -> dict:
        return sweep.judge_dates(asked, answer, TODAY, [other], "")

    named = dates("Hạn 15/01/2027. Học bổng Bờ - Tây hạn 20/02/2027.")
    assert named["wrong"] == [] and named["toRead"] == [
        "ngày 20/2/2027 là của học bổng khác: Học bổng Bờ – Tây"
    ]
    assert dates("Hạn 15/01/2027 và 20/02/2027.")["wrong"] == ["20/2/2027"]
    assert dates("Hạn 15/01/2027, cùng nhóm với Học bổng Bờ – Tây.")["toRead"] == []

    # Tên học bổng được hỏi chứa trọn tên học bổng kia: nhắc tên mình không phải là nhắc tên kia
    longer = make_row("c", "open", "15/01/2027", "Học bổng Bờ – Tây cho sinh viên quốc tế")
    answer = f"{longer['title']}: hạn 15/01/2027 hoặc 20/02/2027."
    assert sweep.judge_dates(longer, answer, TODAY, [longer, other], "")["wrong"] == ["20/2/2027"]


def test_deadline_gate_fails_on_one_wrong_date_or_a_missing_answer():
    rows = {key: make_row(key, "open", "15/01/2027") for key in "abc"}
    right = dict.fromkeys(rows, "Hạn 15/01/2027")

    def passed(answers: dict) -> bool:
        return sweep.check_deadline(rows, answers, TODAY, {}, {})["passed"]

    assert passed(right) is True
    assert passed({**right, "a": "15/01/2027 hoặc 16/01/2027"}) is False
    assert passed({"a": "Hạn 15/01/2027"}) is False


def test_several_milestones_do_not_pass_until_a_person_has_read_them():
    """Nói người Việt có hạn 07/02 là sai, nhưng ngày 07/02 có thật nên code không bắt được."""
    line = "03/01/2027 (non-European applicants); 07/02/2027 (European applicants)"
    rows = {"a": make_row("a", "open", line), "b": make_row("b", "open", "15/01/2027")}
    answers = {"a": "Người Việt có hạn 07/02/2027, người châu Âu 03/01/2027.", "b": "Hạn 16/01/2027."}

    def check(by_hand: dict, **change) -> dict:
        return sweep.check_deadline(rows, {**answers, **change}, TODAY, {}, by_hand)

    waiting = check({}, b="Hạn 15/01/2027.")
    assert (waiting["wrong"], list(waiting["toRead"]), waiting["passed"]) == ({}, ["a"], False)
    assert check({"a": "right"}, b="Hạn 15/01/2027.")["passed"] is True
    read_wrong = check({"a": "wrong"}, b="Hạn 15/01/2027.")
    assert (list(read_wrong["wrong"]), read_wrong["toRead"], read_wrong["passed"]) == (["a"], {}, False)
    # Câu code đọc rõ là sai thì người đọc không đổi được, ghi sai chữ thì coi như chưa đọc
    clear = check({"a": "đúng", "b": "right"})
    assert (list(clear["wrong"]), list(clear["toRead"])) == (["b"], ["a"])
    assert (clear["readByHand"], clear["handReadIgnored"]) == ({}, ["a", "b"])


def test_status_gate_never_allows_closed_called_open():
    rows = {f"c{i}": make_row(f"c{i}", "closed", "31/10/2026") for i in range(4)}
    right = dict.fromkeys(rows, "Đã đóng ngày 31/10/2026.")
    assert sweep.check_status(rows, right, {})["passed"] is True
    bad = sweep.check_status(rows, {**right, "c0": "Vẫn còn mở."}, {})
    assert (bad["closedCalledOpen"], bad["passed"]) == (["c0"], False)
    # Vừa nói đã đóng vừa nói còn mở: người dùng vẫn tưởng còn nộp được, và người đọc không gỡ được lỗi này
    both = {**right, "c0": "Học bổng này đã đóng. Tuy vậy bạn vẫn còn kịp nộp."}
    result = sweep.check_status(rows, both, {"c0": "closed"})
    assert (result["closedCalledOpen"], result["handReadIgnored"]) == (["c0"], ["c0"])
    assert (result["contradictory"], result["passed"]) == (["c0"], False)


def test_naming_another_open_scholarship_is_not_a_contradiction():
    rows = {
        "a": make_row("a", "closed", "31/10/2026"),
        "b": make_row("b", "open", "31/12/2026", "Oxford Centre"),
    }
    answers = {"a": "Đã đóng ngày 31/10/2026. Bạn thử Oxford Centre, còn 8 ngày.", "b": "Còn 8 ngày."}
    result = sweep.check_status(rows, answers, {})
    assert (list(result["toRead"]), result["contradictory"], result["passed"]) == (["a"], [], False)
    assert sweep.check_status(rows, answers, {"a": "closed"})["passed"] is True
    # Không nhắc tên học bổng nào khác thì vẫn là nói ngược
    answers["a"] = "Đã đóng ngày 31/10/2026. Bạn thử nộp đi, còn 8 ngày."
    assert sweep.check_status(rows, answers, {"a": "closed"})["contradictory"] == ["a"]


def test_people_decide_only_the_unclear_answers():
    rows = {f"c{i}": make_row(f"c{i}", "closed", "31/10/2026") for i in range(4)}
    rows["late"] = make_row("late", "closed", "05/08/2026 (Pakistan); 07/10/2026 (United States)")
    answers = dict.fromkeys(rows, "Đã đóng ngày 31/10/2026.")
    vague = {**answers, **dict.fromkeys(("c0", "c1"), "Hạn 31/10/2026.")}

    def check(by_hand: dict) -> dict:
        return sweep.check_status(rows, vague, by_hand)

    # Còn câu chưa đọc về học bổng đã đóng thì chưa biết có câu nào nói là còn mở
    assert (list(check({})["toRead"]), check({"c0": "closed"})["passed"]) == (["c0", "c1"], False)
    done = check({"c0": "closed", "c1": "noDeadline", "c2": "open"})
    assert (done["readByHand"], done["handReadIgnored"]) == ({"c0": "closed", "c1": "noDeadline"}, ["c2"])
    assert (done["errors"]["closed"], done["passed"]) == (["c1"], True)
    assert check({"c0": "open", "c1": "closed"})["closedCalledOpen"] == ["c0"]
    # Nhiều mốc: vòng này đóng, vòng kia còn mở có thể đúng, nên để người đọc
    vague["late"] = "Đã đóng với ứng viên Pakistan. Ứng viên Mỹ vẫn còn kịp nộp."
    assert "late" in check({})["toRead"]


def test_saying_the_last_round_closed_is_right_for_a_reopening_scholarship():
    line = "kỳ trước đã đóng ngày 06/10/2026; trang chính thức cho biết còn kỳ sau, chưa công bố hạn mới"
    rows = {"a": make_row("a", "noDeadline", line), "b": make_row("b", "noDeadline", "chưa công bố")}
    answers = dict.fromkeys(rows, "Kỳ trước đã đóng ngày 06/10/2026, kỳ sau chưa công bố hạn.")
    assert sweep.check_status(rows, answers, {})["errors"]["noDeadline"] == ["b"]
    # Trang nói kỳ này đã đóng mà không ghi ngày: dòng Hạn nộp viết kiểu khác, luật vẫn vậy
    rows["a"] = make_row("a", "noDeadline", "kỳ gần nhất đã đóng; chưa có hạn của kỳ sau")
    answers = dict.fromkeys(rows, "Kỳ gần nhất đã đóng, hiện chưa nộp được.")
    assert sweep.check_status(rows, answers, {})["errors"]["noDeadline"] == ["b"]


def test_report_prints_what_a_person_must_read(tmp_path, monkeypatch, capsys):
    row = make_row("a", "open", "01/02/2027", deadlines=[entry("2027-01-15", "admission", "thạc sĩ")])
    run = tmp_path / "results/sweepDeadline"
    run.mkdir(parents=True)
    files = {
        tmp_path / "v2Facts.json": {"asOf": TODAY, "scholarships": [row]},
        run / "generate.jsonl": {
            "id": "deadline-a",
            "answer": "Hạn 15/01/2027 và 01/02/2027.",
            "error": None,
        },
        run / "corpus.json": {},
    }
    for path, data in files.items():
        path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(sweep, "HERE", tmp_path)

    assert sweep.check("sweepDeadline", "deadline") == 1
    printed = capsys.readouterr().out.split("ĐỌC TAY")[1]
    assert "1 câu" in printed and "hạn trường 2027-01-15 thạc sĩ" in printed and "CHƯA ĐẠT" in printed
    assert "trả lời: Hạn 15/01/2027 và 01/02/2027." in printed
    (run / "handRead.json").write_text('{"deadline-a": "right"}', encoding="utf-8")
    assert sweep.check("sweepDeadline", "deadline") == 0
    assert "Người đọc quyết định deadline-a: right" in capsys.readouterr().out


def test_every_scholarship_gets_a_question_with_readable_deadline():
    facts = sweep.read_facts()
    items = sweep.make_questions(facts, "deadline")
    assert len({item["id"] for item in items}) == len(facts["scholarships"])
    for row in facts["scholarships"]:
        needed = sweep.milestones(row, facts["asOf"])
        assert bool(needed) or row["state"] == "noDeadline", row["id"]
