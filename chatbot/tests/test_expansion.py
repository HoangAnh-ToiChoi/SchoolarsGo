"""Nguồn mở rộng: bản thu thập chỉ là một ý kiến, code kiểm lại trên trang gốc. Học bổng trong test là bịa."""

import json
from datetime import date

import pytest

from chatbot.cli import expand
from chatbot.cli.main import main
from chatbot.crawl.fetch import cache_name
from chatbot.enrich.expansion import (
    approve_record,
    availability,
    by_urgency,
    note_days,
    pack,
    page_name,
    page_urls,
    quote_status,
    to_item,
)
from chatbot.enrich.record import Extracted

SITE = "https://vega.example/"
APPLY = "https://vega.example/apply"
QUOTE = "Scholarship applications close on 12.01.2027."
TEXT = f"VEGA Master\n{QUOTE}\nStudents from all countries may apply."
TODAY = date(2026, 12, 23)


def collected(**changes) -> dict:
    base = {
        "scholarshipId": "s1",
        "title": "Erasmus Mundus VEGA: Joint Master in Very Long Names of Things",
        "officialUrl": SITE,
        "deadlines": [{"kind": "application", "date": "2027-01-12", "appliesTo": ""}],
        "benefits": ["Học phí"],
        "evidence": {
            "deadlines": [{"url": APPLY, "quote": QUOTE}],
            "degrees": [{"url": "https://www.eacea.ec.europa.eu/x", "quote": "VEGA"}],
            "benefits": [{"url": APPLY, "quote": "Tuition is covered."}],
        },
    }
    return pack({**base, **changes})


def result(day="2027-01-12") -> dict:
    evidence = {"deadlines": [{"url": APPLY, "quote": QUOTE}]}
    run = Extracted(deadlines=[{"kind": "application", "date": day}], evidence=evidence).model_dump(
        mode="json"
    )
    return {"scholarshipId": "s1", "title": "x", "raw": run, "second": run, "kept": run, "issues": []}


def test_pages_come_from_the_programme_not_the_catalogue():
    assert page_urls(collected()) == [SITE, APPLY]


def test_quotes_are_compared_with_the_real_page():
    status = quote_status(collected(), {APPLY: TEXT})
    assert status == {"deadlines": "ok", "degrees": "noPage", "benefits": "notFound"}


def test_value_agreed_by_everyone_is_approved_and_unproven_text_is_labelled():
    item = to_item(collected(), {SITE: TEXT, APPLY: TEXT}, {SITE: "ok"})
    record = approve_record(collected(recurring=True), result(), item, TODAY)
    assert record["fields"]["deadlines"]["status"] == "autoApproved"
    assert record["texts"]["benefits"] == {"value": ["Học phí"], "quoteVerified": False}
    # recurring không có câu trích trên trang thì coi như chưa rõ
    assert record["recurring"] is None


def test_deadline_that_differs_from_the_collected_one_waits_for_a_person():
    item = to_item(collected(), {APPLY: TEXT}, {SITE: "HTTP 403"})
    other = collected(deadlines=[{"kind": "application", "date": "2027-01-15", "appliesTo": ""}])
    field = approve_record(other, result(), item, TODAY)["fields"]["deadlines"]
    assert field["status"] == "pending" and field["why"] == "hạn khác với bản thu thập"


def test_public_file_holds_no_quote_but_still_proves_it():
    record = collected()
    assert QUOTE not in json.dumps(record) and record["benefits"] == ["Học phí"]
    joined = pack(
        {
            "title": "x",
            "evidence": {"cycle": [{"url": SITE, "quote": "VEGA Master … all countries may apply"}]},
        }
    )
    assert quote_status(joined, {SITE: TEXT}) == {"cycle": "ok"}


def test_country_comes_from_wherever_the_collector_wrote_it():
    assert collected()["country"] == "Europe"
    assert pack({"title": "Vega", "country": "Nhật Bản"})["country"] == "Japan"
    assert pack({"title": "Vega", "sources": [{"url": SITE, "country": "Germany"}]})["country"] == "Germany"


def test_past_deadline_seen_by_everyone_is_kept_as_the_previous_round():
    quote = "Applications closed on 12 January 2026."
    text = f"VEGA Master\n{quote}"
    past = result("2026-01-12")
    for run in ("raw", "second", "kept"):
        past[run]["evidence"] = {"deadlines": [{"url": APPLY, "quote": quote}]}
    known = collected(deadlines=[{"kind": "application", "date": "2026-01-12", "appliesTo": ""}])
    item = to_item(known, {APPLY: text}, {})
    assert approve_record(known, past, item, TODAY)["fields"]["deadlines"]["status"] == "autoApproved"
    unknown = collected(deadlines=[])
    assert approve_record(unknown, past, item, TODAY)["fields"]["deadlines"]["status"] == "pending"


def test_press_page_never_proves_a_value():
    item = to_item(collected(sourceKind="press"), {APPLY: TEXT}, {})
    assert approve_record(collected(), result(), item, TODAY)["fields"]["deadlines"]["status"] == "pending"


def test_nearest_deadline_goes_first():
    late = collected(scholarshipId="s2", deadlines=[{"kind": "application", "date": "2027-03-01"}])
    past = collected(scholarshipId="s0", deadlines=[{"kind": "application", "date": "2026-05-01"}])
    assert [r["scholarshipId"] for r in by_urgency([past, late, collected()], TODAY)] == ["s1", "s2", "s0"]


def test_vietnamese_title_is_reduced_to_the_name_on_the_page():
    assert (
        page_name("Học bổng Vega Alba Foundation cho học sinh Việt Nam (bậc đại học)")
        == "Vega Alba Foundation"
    )
    assert page_name("Erasmus Mundus VEGA: Joint Master") == "VEGA"
    assert page_name("VLIR-UOS ICP Connect: Master of Vela Science") == "Master of Vela Science"
    assert page_name("Alba Scholarship 2027") == "Alba Scholarship 2027"


def test_quote_in_the_middle_of_a_japanese_sentence_is_found():
    record = pack({"title": "x", "evidence": {"cycle": [{"url": SITE, "quote": "2027年度の奨学生"}]}})
    assert quote_status(record, {SITE: "当財団は2027年度の奨学生を募集します"}) == {"cycle": "ok"}


def test_slash_dates_are_read_day_first_only_when_the_page_proves_it():
    proven = "Application deadline: | 01/02/27 |\nOther programme | 28/02/2027 |"
    noted = note_days(proven)
    assert "01/02/27 (= 2027-02-01)" in noted and "28/02/2027 (= 2027-02-28)" in noted
    assert note_days("Deadline 01/02/27") == "Deadline 01/02/27"
    assert note_days("01/02/27 and 02/28/27") == "01/02/27 and 02/28/27"
    quote = {"deadlines": [{"url": APPLY, "quote": proven.splitlines()[0]}]}
    record = collected(evidence=quote)
    page = to_item(record, {APPLY: proven}, {})["pages"][0]["text"]
    assert page == noted and quote_status(record, {APPLY: page}) == {"deadlines": "ok"}


def test_availability():
    assert availability(["2026-05-01", "2027-01-12"], None, TODAY) == "open"
    assert availability(["2026-05-01"], True, TODAY) == "reopening"
    assert availability(["2026-05-01"], None, TODAY) == "closed"
    assert availability([], True, TODAY) == "unknown"


def test_commands_end_to_end(tmp_path, monkeypatch):
    monkeypatch.setattr(expand, "PAGES", tmp_path / "pages")
    monkeypatch.setattr(expand, "OUT", tmp_path / "crawl")
    monkeypatch.setattr(expand, "INPUT", tmp_path / "expansionInput.json")
    monkeypatch.setattr(expand, "TODO", tmp_path / "todo.json")
    (tmp_path / "pages").mkdir()
    (tmp_path / "pages" / f"{cache_name(APPLY)}.html").write_text(
        "<body><h1>VEGA Master</h1>" + "".join(f"<p>{line}</p>" for line in TEXT.split("\n")) + "</body>"
    )

    async def no_network(urls):
        return {SITE: {"status": "skipped", "reason": "HTTP 403"}, APPLY: {"status": "ok"}}

    monkeypatch.setattr(expand, "crawl", no_network)
    source, facts = tmp_path / "erasmus.json", tmp_path / "facts.json"
    raw = {**collected(), "evidence": {"deadlines": [{"url": APPLY, "quote": QUOTE}]}}
    source.write_text(json.dumps([raw]), encoding="utf-8")
    packed = tmp_path / "expansion.json"
    main(["expandPack", "--in", str(source), "--out", str(packed)])
    facts.write_text(json.dumps({"results": [result()]}), encoding="utf-8")
    main(["expandInput", "--in", str(packed)])
    assert len(json.loads((tmp_path / "todo.json").read_text())["items"]) == 1
    main(["expandInput", "--in", str(packed), "--done", str(facts)])
    assert json.loads((tmp_path / "todo.json").read_text())["items"] == []
    sheet = tmp_path / "sheet.html"
    main(["expandApprove", "--in", str(packed), "--results", str(facts), "--sheet", str(sheet)])
    (record,) = json.loads((tmp_path / "crawl" / "approvedExpansion.json").read_text(encoding="utf-8"))
    assert record["fields"]["deadlines"]["value"][0]["date"] == "2027-01-12" and sheet.exists()
    # Người đã duyệt thì thắng máy, kể cả khi chạy lại lệnh
    owner = tmp_path / "ownerDecisions.json"
    human = {"status": "approved", "value": [{"date": "2027-01-15", "appliesTo": "", "general": True}]}
    key = record["scholarshipId"]
    owner.write_text(json.dumps({key: {"fields": {"deadlines": {**human, "sources": [APPLY]}}}}))
    approving = ["expandApprove", "--in", str(packed), "--results", str(facts), "--owner", str(owner)]
    main(approving)
    (record,) = json.loads((tmp_path / "crawl" / "approvedExpansion.json").read_text(encoding="utf-8"))
    assert record["fields"]["deadlines"] == {**human, "sources": [APPLY]}
    # Trang máy không tải được: vẫn có bản ghi, chỉ gồm phần người duyệt
    facts.write_text(json.dumps({"results": []}), encoding="utf-8")
    main(approving)
    (record,) = json.loads((tmp_path / "crawl" / "approvedExpansion.json").read_text(encoding="utf-8"))
    assert record["fields"] == {"deadlines": {**human, "sources": [APPLY]}} and record["texts"] == {}
    owner.write_text(json.dumps({"idGoNham": {"fields": {}}}))
    with pytest.raises(SystemExit, match="idGoNham"):
        main(approving)
    # Văn bản trang bên thứ ba không được lọt vào thư mục commit
    assert "Students from all countries" not in (tmp_path / "crawl" / "expansionScan.json").read_text()
