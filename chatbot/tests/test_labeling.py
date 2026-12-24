import json
from datetime import date

import pytest

from chatbot.enrich.labeling import (
    apply_review,
    by_deadline,
    fixed_value,
    one_row_per_key,
    pages_of,
    split_hold,
)
from chatbot.enrich.review import read_review

URL = "https://uni.example/a"
TODAY = date(2026, 12, 23)


def day(text, scope=""):
    return {"date": text, "appliesTo": scope, "general": not scope}


def field(status, *values):
    return {"status": status, "values": list(values), "sources": [URL]}


CONTEXT = {
    "aaaaaaaa": {
        "id": "aaaaaaaa-1", "title": "Alba", "kind": "new",
        "fields": {
            "deadlines": field("pending", day("2027-01-10"), day("2027-02-01", "Y khoa")),
            "cycle": field("pending", "2027", "2027/2028"),
            "officialUrl": field("pending", URL),
            "eligibleForVietnam": field("autoApproved", True),
            "amounts": field("autoApproved", {"value": 10.0, "unit": "EUR", "appliesTo": ""},
                             {"value": 20.0, "unit": "EUR", "appliesTo": "PhD"}),
        },
    },
    "bbbbbbbb": {
        "id": "bbbbbbbb-2", "title": "Vela", "kind": "old",
        "fields": {"deadlines": field("pending", day("2026-12-30"))},
    },
}  # fmt: skip


def said(key, verdict="Đúng", fix=None):
    short, name, suggested = key.split("|", 2)
    about = {"scholarshipId": short, "field": name, "suggested": suggested}
    return {**about, "verdict": verdict, "fix": fix, "note": ""}


def test_waiting_field_needs_every_value_and_keeps_the_scope():
    half = apply_review([said("aaaaaaaa|deadlines|2027-01-10")], CONTEXT)
    assert half["fields"] == {} and half["waiting"] == ["Alba, Hạn nộp"]
    full = [
        said("aaaaaaaa|deadlines|2027-01-10", "Sai", ""),
        said("aaaaaaaa|deadlines|2027-02-01", "Sai", "2027-02-03"),
    ]
    done = apply_review(full, CONTEXT)["fields"]["aaaaaaaa-1"]["deadlines"]
    assert done == {"status": "approved", "value": [day("2027-02-03", "Y khoa")], "sources": [URL]}


def test_unsure_answer_removes_the_value():
    done = apply_review([said("bbbbbbbb|deadlines|2026-12-30", "Không chắc")], CONTEXT)
    assert done["fields"]["bbbbbbbb-2"]["deadlines"]["status"] == "unsure"


def test_a_correct_sample_changes_nothing_but_a_wrong_one_does():
    assert apply_review([said("aaaaaaaa|amounts|20.0 EUR")], CONTEXT)["fields"] == {}
    wrong = apply_review([said("aaaaaaaa|amounts|20.0 EUR", "Sai", "10.000")], CONTEXT)
    assert [item["value"] for item in wrong["fields"]["aaaaaaaa-1"]["amounts"]["value"]] == [10.0, 10000.0]
    other = apply_review([said("aaaaaaaa|eligibleForVietnam|True", "Sai", "Không")], CONTEXT)
    assert other["fields"]["aaaaaaaa-1"]["eligibleForVietnam"]["value"] is False


def test_single_value_field_and_corrected_link():
    both = [said("aaaaaaaa|cycle|2027"), said("aaaaaaaa|cycle|2027/2028")]
    assert "chỉ có một giá trị" in apply_review(both, CONTEXT)["problems"][0]
    one = [said("aaaaaaaa|cycle|2027"), said("aaaaaaaa|cycle|2027/2028", "Sai", "")]
    assert apply_review(one, CONTEXT)["fields"]["aaaaaaaa-1"]["cycle"]["value"] == "2027"
    link = apply_review([said(f"aaaaaaaa|officialUrl|{URL}", "Sai", "https://new.example/")], CONTEXT)
    assert link["fields"]["aaaaaaaa-1"]["officialUrl"]["sources"] == ["https://new.example/"]


def test_problems_are_reported_not_guessed():
    rows = [
        said("cccccccc|deadlines|2027-01-01"),
        said("bbbbbbbb|deadlines|2027-09-09"),
        said(f"aaaaaaaa|officialUrl|{URL}", "Sai", "trang chủ"),
        said("aaaaaaaa|cycle|2027"),
        said("aaaaaaaa|cycle|2027", "Không chắc"),
    ]
    text = "\n".join(apply_review(rows, CONTEXT)["problems"])
    for part in ("không có trong lượt", "không còn là giá trị", "không phải link", "trả lời khác nhau"):
        assert part in text
    with pytest.raises(ValueError, match="bậc học"):
        fixed_value("degrees", "Cử nhân", "Master")


def test_confirmed_suspect_is_held_out():
    assert "Nghi đã đóng" in apply_review([said("bbbbbbbb|closed|")], CONTEXT)["hold"]["bbbbbbbb-2"]
    assert apply_review([said("bbbbbbbb|closed|", "Không chắc")], CONTEXT)["hold"] == {}


def test_ended_scholarship_stays_searchable_and_conflicts_are_named():
    def about(*days):
        return {"deadlines": {"status": "approved", "value": [day(text) for text in days]}}

    hold = {key: "Người duyệt xác nhận: Nghi đã đóng." for key in ("past", "future", "none")}
    hold |= {"twin": "Người duyệt xác nhận: Nghi trùng."}
    fields = {
        "past": about("2026-01-01", "2026-12-22"),
        "future": about("2027-01-01"),
        "twin": about("2027-01-01"),
    }
    found = split_hold({"hold": hold, "fields": fields}, TODAY)
    assert (found["ended"], found["conflicts"]) == (["past"], ["future"])
    assert found["keep"].keys() == {"future", "none", "twin"}


def test_rows_are_grouped_urgent_first_and_a_scholarship_is_never_split():
    rows = [
        {"Khóa": "aaaaaaaa|deadlines|2027-01-10", "Máy gợi ý": "A"},
        {"Khóa": "bbbbbbbb|deadlines|2026-12-30", "Máy gợi ý": "B"},
        {"Khóa": "aaaaaaaa|deadlines|2027-01-10", "Máy gợi ý": "A2"},
        {"Khóa": "aaaaaaaa|cycle|2027", "Máy gợi ý": "C"},
    ]
    single = one_row_per_key(rows)
    assert [row["Máy gợi ý"] for row in single] == ["A; A2", "B", "C"]
    pages = pages_of(by_deadline(single, CONTEXT, TODAY), size=2)
    assert [[row["Khóa"][:8] for row in page] for page in pages] == [["bbbbbbbb"], ["aaaaaaaa", "aaaaaaaa"]]


def test_downloaded_file_reaches_the_right_place(tmp_path, monkeypatch):
    from chatbot.cli import labeling
    from chatbot.cli.main import main

    monkeypatch.setattr(labeling, "OUT", tmp_path)
    before = {
        "ownerDecisions": {"aaaaaaaa-1": {"title": "Alba", "fields": {"deadlines": {"status": "approved"}}}},
        "approvedV2": [{"scholarshipId": "bbbbbbbb-2", "title": "Vela", "fields": {}}],
        "v2Hold": {"x": "lý do cũ"},
        "context": CONTEXT,
    }
    for name, data in before.items():
        (tmp_path / f"{name}.json").write_text(json.dumps(data), encoding="utf-8")
    lines = [
        (f"aaaaaaaa|officialUrl|{URL}", "Đúng", ""),
        ("aaaaaaaa|cycle|2027", "Đúng", ""),
        ("aaaaaaaa|cycle|2027/2028", "Sai", "Bỏ"),
        ("bbbbbbbb|deadlines|2026-12-30", "Sai", "31/12/2026"),
        ("bbbbbbbb|notVietnam|", "Đúng", ""),
        ("aaaaaaaa|deadlines|2027-01-10", "", ""),
    ]
    page = [{"Khóa": k, "Duyệt": v, "Sửa thành": fix, "Ghi chú": ""} for k, v, fix in lines]
    result = tmp_path / "01-ketQua.json"
    result.write_text(json.dumps(page), encoding="utf-8")
    command = ["labelApply", "--in", str(result), "--context", str(tmp_path / "context.json")]

    def saved(name):
        return json.loads((tmp_path / f"{name}.json").read_text(encoding="utf-8"))

    main([*command, "--dryRun"])
    assert all(saved(name) == data for name, data in before.items())
    main([*command, "--decidedAt", "2026-12-24"])
    alba = saved("ownerDecisions")["aaaaaaaa-1"]
    assert (
        alba["fields"].keys() == {"deadlines", "officialUrl", "cycle"} and alba["decidedAt"] == "2026-12-24"
    )
    assert saved("approvedV2")[0]["fields"]["deadlines"]["value"] == [day("2026-12-31")]
    assert saved("v2Hold").keys() == {"x", "bbbbbbbb-2"}
    page[0]["Sửa thành"], page[0]["Duyệt"] = "không phải link", "Sai"
    result.write_text(json.dumps(page), encoding="utf-8")
    kept = saved("ownerDecisions")
    with pytest.raises(SystemExit, match="Chưa ghi gì"):
        main(command)
    assert saved("ownerDecisions") == kept


def test_drop_word_reads_as_an_empty_fix(tmp_path):
    path = tmp_path / "ketQua.json"
    row = {"Khóa": "aaaaaaaa|deadlines|2027-01-10", "Duyệt": "Sai", "Sửa thành": "bỏ", "Ghi chú": ""}
    path.write_text(json.dumps([row]), encoding="utf-8")
    decisions, problems = read_review(path)
    assert decisions[0]["fix"] == "" and not problems


def test_rows_go_to_the_task_that_matches_their_urgency():
    from chatbot.cli.labeling import task_of

    sample, wait = (
        {"Vì sao hỏi": "Mẫu kiểm: máy đã tự duyệt"},
        {"Vì sao hỏi": "Chờ duyệt: hai lượt khác nhau"},
    )
    cases = [
        ("aaaaaaaa|deadlines|2027-01-10", sample, "hanNop"),
        ("aaaaaaaa|degrees|Master", sample, "mauKiem"),
        ("aaaaaaaa|deadlines|2027-01-10", wait, "hocBongCho"),
        ("bbbbbbbb|officialUrl|https://a.b", wait, "conThieu"),
        ("aaaaaaaa|cycle|2027", wait, "khongGap"),
        ("bbbbbbbb|closed|", {}, "conThieu"),
    ]
    assert [task_of({"Khóa": key, **why}, {"aaaaaaaa"}) for key, why, _ in cases] == [c[2] for c in cases]
