"""Bảng duyệt Excel: máy chỉ gợi ý, người duyệt; đọc lại phải chặt."""

import json
import re
from datetime import date

import pytest
from openpyxl import load_workbook

from chatbot.enrich.record import Extracted
from chatbot.enrich.review import (
    HEADERS,
    NONE,
    batch_rows,
    open_status,
    read_review,
    review_rows,
    show_item,
    write_sheet,
)
from chatbot.enrich.review_page import write_page

TODAY = date(2026, 12, 23)
URL = "https://uni.edu/award"


def results() -> list[dict]:
    kept = Extracted(
        deadlines=[
            {"kind": "application", "date": "2027-01-31", "appliesTo": "Y khoa"},
            {"kind": "application", "date": "2027-05-15"},
        ],
        eligibleForVietnam=True,
        cycle="2027",
        evidence={
            "deadlines": [
                {"url": URL, "quote": "by 31 January 2027"},
                {"url": URL, "quote": "by 15 May 2027"},
            ],
            "cycle": [{"url": URL, "quote": '=HYPERLINK("http://evil.example")'}],
        },
    )
    return [{"scholarshipId": "abcdefgh-1", "title": "Award", "kept": kept.model_dump(mode="json")}]


def answers(**changes) -> dict:
    base = {
        "deadlines": ["2027-01-31", "2027-05-15"],
        "eligibleForVietnam": True,
        "cycle": "2027",
        "applicationUrl": None,
    }
    return {"abcdefgh": base | changes}


def sheet_at(tmp_path, **changes):
    path = tmp_path / "duyet.xlsx"
    write_sheet(review_rows(results(), answers(**changes), {"abcdefgh": URL}, TODAY), path)
    return path


def fill(path, item: str, **values) -> None:
    book = load_workbook(path)
    names = list(HEADERS)
    for row in book["Duyệt"].iter_rows(min_row=2):
        if row[names.index("Khóa")].value.split("|")[1] == item:
            for name, value in values.items():
                row[names.index(name.replace("_", " "))].value = value
            break
    book.save(path)


def test_each_value_has_its_own_row_and_quote():
    rows = review_rows(results(), answers(), {}, TODAY)
    days = [row for row in rows if row["Mục cần duyệt"] == "Hạn nộp"]
    assert [row["Máy gợi ý"] for row in days] == ["31/01/2027 — Y khoa", "15/05/2027"]
    assert [row["Câu trích"] for row in days] == ["by 31 January 2027", "by 15 May 2027"]
    assert len(rows) == 6 and not any(row["Lệch?"] for row in rows)


def test_disagreements_come_first():
    rows = review_rows(results(), answers(eligibleForVietnam=False, deadlines=["2027-01-31"]), {}, TODAY)
    assert {row["Mục cần duyệt"] for row in rows[:2]} == {"Hạn nộp", "Người Việt nộp được không"}
    assert [row["Mức"] for row in rows] == sorted(row["Mức"] for row in rows)


def test_a_date_only_in_the_answer_key_is_not_hidden():
    rows = review_rows(results(), answers(deadlines=["2027-01-31", "2027-05-15", "2027-08-01"]), {}, TODAY)
    assert rows[0]["Máy gợi ý"] == NONE and rows[0]["Đáp án đọc tay"] == "01/08/2027"


def test_an_unsettled_answer_is_not_a_disagreement():
    rows = review_rows(results(), answers(cycle=None, skip=["cycle"]), {}, TODAY)
    cycle = next(row for row in rows if row["Mục cần duyệt"] == "Kỳ tuyển")
    assert not cycle["Lệch?"] and "chưa chốt" in cycle["Đáp án đọc tay"]


def test_open_status_is_computed_from_dates():
    assert open_status({"2026-12-23"}, TODAY) == "Còn hạn"
    assert open_status({"2026-12-22"}, TODAY) == "Đã hết hạn"
    assert open_status(set(), TODAY).startswith("Chưa rõ")


def test_verdicts_start_empty_and_web_text_is_never_a_formula(tmp_path):
    path = sheet_at(tmp_path)
    assert read_review(path) == ([], [])
    cells = [cell for row in load_workbook(path)["Duyệt"].iter_rows(min_row=2) for cell in row]
    assert not any(cell.data_type == "f" for cell in cells)
    with pytest.raises(SystemExit, match="đã có"):
        sheet_at(tmp_path)


@pytest.mark.parametrize("fix", ["15/02/2027", " 15/2/2027 "])
def test_reads_back_decisions(tmp_path, fix):
    path = sheet_at(tmp_path)
    fill(path, "deadlines", Duyệt="Sai", Sửa_thành=fix, Ghi_chú="xem trang trường")
    fill(path, "cycle", Duyệt="Đúng")
    decisions, problems = read_review(path)
    assert not problems and len(decisions) == 2
    fixed = next(item for item in decisions if item["field"] == "deadlines")
    assert (fixed["suggested"], fixed["fix"], fixed["note"]) == (
        "2027-01-31",
        "2027-02-15",
        "xem trang trường",
    )


@pytest.mark.parametrize(
    ("values", "problem"),
    [
        ({"Duyệt": "Sai"}, "Sửa thành"),
        ({"Duyệt": "ok"}, "không hợp lệ"),
        ({"Duyệt": "Sai", "Sửa_thành": "tháng 2"}, "ngày/tháng/năm"),
        ({"Duyệt": "Đúng", "Khóa": "x"}, "không hợp lệ"),
    ],
)
def test_bad_rows_are_reported_not_guessed(tmp_path, values, problem):
    path = sheet_at(tmp_path)
    fill(path, "deadlines", **values)
    decisions, problems = read_review(path)
    assert not decisions and problem in problems[0]


def test_page_holds_the_same_rows_and_web_text_cannot_break_out(tmp_path):
    rows = review_rows(results(), answers(), {"abcdefgh": URL}, TODAY)
    rows[0]["Câu trích"] = "</script><script>alert(1)</script>"
    path = tmp_path / "duyet.html"
    write_page(rows, path)
    text = path.read_text(encoding="utf-8")
    data = re.search(r'type="application/json">(.*?)</script>', text, re.S)[1]
    assert json.loads(data)["rows"] == rows
    assert "alert(1)</script>" not in text


def test_reads_json_from_the_page_with_the_same_rules(tmp_path):
    blank = {"Sửa thành": "", "Ghi chú": ""}
    path = tmp_path / "ketQua.json"
    lines = [
        {**blank, "Khóa": "abcdefgh|deadlines|2027-01-31", "Duyệt": "Sai", "Sửa thành": "15/02/2027"},
        {**blank, "Khóa": "abcdefgh|cycle|2027", "Duyệt": ""},
        {**blank, "Khóa": "abcdefgh|open|Còn hạn", "Duyệt": "Sai"},
    ]
    path.write_text(json.dumps(lines), encoding="utf-8")
    decisions, problems = read_review(path)
    assert [item["fix"] for item in decisions] == ["2027-02-15"]
    assert len(problems) == 1 and "dòng 4" in problems[0]
    path.write_text("{}", encoding="utf-8")
    with pytest.raises(SystemExit, match="JSON"):
        read_review(path)


def test_batch_asks_pending_values_samples_and_suspects(tmp_path):
    day = {"date": "2027-01-31", "appliesTo": "Y khoa", "general": False}
    waiting = {
        "status": "pending",
        "value": None,
        "sources": [],
        "suggestions": [day],
        "why": "chưa có câu trích",
    }
    auto = {"status": "autoApproved", "value": ["Master", "PhD"], "sources": [URL]}
    human = {"status": "approved", "value": "2027", "sources": []}
    fields = {"deadlines": waiting, "degrees": auto, "cycle": human}
    records = [
        {"scholarshipId": "abcdefgh-1", "title": "Award", "fields": fields},
        {"scholarshipId": "zzzzzzzz-2", "title": "Zeta", "fields": {}},
        {"scholarshipId": "yyyyyyyy-3", "title": "Quiet", "fields": {"minGpa": waiting}},
    ]  # fmt: skip
    scan = {
        "flags": {"zzzzzzzz-2": {"closed": ["official: now closed"], "notVietnam": []}},
        "duplicates": [],
    }
    proofs = {r["scholarshipId"]: {"evidence": {}, "sourceUrl": URL} for r in records}
    rows = batch_rows(records, proofs, {("abcdefgh-1", "degrees", 1)}, scan, date(2027, 3, 1))
    shown = [(row["Học bổng"], row["Mục cần duyệt"], row["Máy gợi ý"]) for row in rows]
    assert shown == [
        ("Zeta", "Nghi đã đóng", "Có thể đã đóng nhận đơn"),
        ("Award", "Hạn nộp", "31/01/2027 (đã qua) — chỉ áp dụng: Y khoa"),
        ("Award", "Bậc học", "PhD"),
    ]
    path = tmp_path / "ketQua.json"
    lines = [{"Khóa": row["Khóa"], "Duyệt": "Đúng", "Sửa thành": "", "Ghi chú": ""} for row in rows]
    path.write_text(json.dumps(lines), encoding="utf-8")
    decisions, problems = read_review(path)
    assert not problems and len(decisions) == len(rows)


def test_score_without_scale_is_shown():
    assert "không ghi thang" in show_item("minGpa", {"value": 8.0, "scale": None, "appliesTo": ""}, TODAY)
