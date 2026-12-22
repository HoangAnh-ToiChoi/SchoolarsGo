"""Trích dữ liệu làm giàu: tách văn bản, chọn link chính thức, bộ kiểm bằng code, vòng sửa, chấm điểm."""

import json
from argparse import Namespace
from datetime import date

import httpx
import pytest

from chatbot.cli import enrich as cli
from chatbot.crawl.official import choose_official, is_form, subpages
from chatbot.crawl.text import page_text, plain, words
from chatbot.enrich.check import check, dates_in, numbers_in, years_in
from chatbot.enrich.extract import PROMPT_VERSION, ModelOutput, extract_one, review
from chatbot.enrich.grade import grade, total, years
from chatbot.enrich.record import MAX_QUOTE, Extracted, is_closed

URL = "https://uni.edu/award"
PAGE = """## Global Award 2027/2028
Applications close on 30 June 2027. The award pays £10,000 towards tuition for Master students.
Applicants need IELTS 6.5. [Apply now](https://apply.uni.edu/x)"""


def record(**changes) -> Extracted:
    quotes = {
        "degrees": "for Master students",
        "deadlines": "Applications close on 30 June 2027",
        "deadlineStatus": "Applications close on 30 June 2027",
        "minIelts": "Applicants need IELTS 6.5",
        "amounts": "The award pays £10,000",
        "cycle": "Global Award 2027/2028",
    }
    values = {
        "degrees": ["Master"],
        "deadlines": [{"kind": "application", "date": "2027-06-30"}],
        "deadlineStatus": "announced",
        "minIelts": [{"value": 6.5}],
        "amounts": [{"value": 10000, "unit": "GBP"}],
        "cycle": "2027/2028",
        "applicationUrl": "https://apply.uni.edu/x",
        "evidence": {name: [{"url": URL, "quote": quote}] for name, quote in quotes.items()},
    }
    return Extracted(**(values | changes))


def test_page_text_keeps_headings_and_links_and_drops_menus():
    html = """<nav>Menu</nav><main><h2>Who&nbsp;can apply</h2><ul><li>Vi\u00adetnam</li></ul>
    <p>See <a href="/how">how to <b>apply</b></a></p><script>x()</script></main><footer>chân</footer>"""
    text = page_text(html, "https://uni.edu/a/")
    assert text == "## Who can apply\n- Vietnam\nSee [how to apply](https://uni.edu/how)"
    assert plain(text) == "Who can apply Vietnam See how to apply"


def test_small_article_box_is_not_the_content():
    html = f"<div>{'nội dung chính ' * 60}</div><article>Bài liên quan</article>"
    assert page_text(html, URL).startswith("nội dung chính")


def test_official_link_prefers_the_website_section_over_adverts_and_forms():
    links = [
        {
            "url": "https://apply.uni.edu/x",
            "text": "Apply",
            "reasons": ["chữ apply", "tên miền trường / cơ quan"],
        },
        {"url": "https://uni.edu/how", "text": "admission", "reasons": ["chữ apply"]},
        {"url": "https://trust.org/award", "text": "https://trust.org/award", "reasons": []},
    ]
    text = (
        "[admission](https://uni.edu/how)\nWebsite:\nLink: [https://trust.org/award](https://trust.org/award)"
    )
    assert choose_official(links, "Global Award", text)["url"] == "https://trust.org/award"
    assert choose_official(links, "Global Award")["url"] == "https://uni.edu/how"
    assert is_form("https://forms.cloud.microsoft/x")


def test_subpages_stay_on_the_site():
    text = (
        "[Eligibility](https://uni.edu/e#top) [Deadline](https://other.org/d) [Contact](https://uni.edu/c)\n"
        "[How to apply](https://uni.edu/a.pdf) [Key dates](https://www.uni.edu/dates)"
    )
    assert subpages(text, URL) == ["https://uni.edu/e", "https://www.uni.edu/dates"]


def test_dates_numbers_years():
    assert dates_in("12.01.2027") == dates_in("January 12th. 2027") == {date(2027, 1, 12)}
    assert dates_in("12/01/2027") == set()
    assert dates_in("by June 3rd, 2026 or 30 Sept 2026, not 31 February 2026; 2027-01-15") >= {
        date(2026, 6, 3),
        date(2027, 1, 15),
    }
    end = {date(2027, 1, 29), date(2027, 4, 20)}
    assert dates_in("締切は2027年1月29日(金)から4月20日") == dates_in("２０２７年１月２９日～4月20日") == end
    assert dates_in("令和8年5月20日") == {date(2026, 5, 20)} and years_in("令和8年度") == {2026}
    assert dates_in("2026年12月1日～1月15日") == {date(2026, 12, 1)}
    assert dates_in("20 26年9月30日") == {date(2026, 9, 30)} and years_in("20 26年度") == {2026}
    assert dates_in("26年9月30日") == set()
    assert dates_in("September 1(Tue.), 2026") == {date(2026, 9, 1)} and years_in("は2027年度") == {2027}
    assert numbers_in("£10,000 and 6.5.") == {10000, 6.5}
    assert years_in("2026-27") == years_in("2026/2027") == {2026, 2027}


def test_check_accepts_a_proven_record():
    assert check(record(), {URL: PAGE}) == []


@pytest.mark.parametrize(
    ("changes", "expected"),
    [
        ({"evidence": {}}, "degrees: có giá trị nhưng không có câu trích"),
        (
            {"deadlines": [{"kind": "application", "date": "2027-07-30"}]},
            "2027-07-30 không có trong câu trích",
        ),
        ({"minIelts": [{"value": 7}]}, "số 7 không có trong câu trích"),
        ({"cycle": "2025/2026"}, "cycle: năm không có"),
        ({"applicationUrl": "https://evil.example"}, "applicationUrl: link không có"),
    ],
)
def test_check_reports_unproven_values(changes, expected):
    assert any(expected in issue for issue in check(record(**changes), {URL: PAGE}))


def test_check_rejects_invented_quotes_and_pages():
    bad = record().model_dump(mode="json")
    bad["evidence"]["degrees"][0]["quote"] = "for PhD students"
    bad["evidence"]["cycle"][0]["url"] = ""
    issues = check(Extracted(**bad), {URL: PAGE})
    assert "degrees: câu trích không có nguyên văn trong trang" in issues
    assert "cycle: bằng chứng dẫn trang không có trong nguồn" in issues


def test_quotes_ignore_typography_but_not_wording():
    page = words("Bachelor’s transcript\n- Curriculum Vitae\n- £10,000 a year")
    assert words("bachelor's transcript, Curriculum Vitae") in page
    assert words("£10,000") in page
    for wrong in ("£1,000", "£10,00", "transcript bachelor's", "bachelor"):
        assert words(wrong) not in page


def test_closed_needs_an_announced_past_date():
    assert is_closed(record(), date(2027, 7, 1))
    assert not is_closed(record(), date(2027, 6, 30))
    assert not is_closed(record(deadlineStatus="varies"), date(2028, 1, 1))


def reply(quote: str) -> dict:
    lists = ("deadlines", "minIelts", "minGpa", "fields", "eligibility", "requirements", "benefits")
    singles = ("deadlineStatus", "eligibleForVietnam", "cycle", "applicationUrl", "officialUrl")
    amounts = [
        {"quote": "The award pays £10,000 towards tuition", "page": 1, "value": 10000, "unit": "GBP"},
        {"quote": "The award pays £10,000 towards tuition", "page": 1, "value": 50, "unit": "%"},
    ]
    output = {
        **{name: [] for name in lists},
        **{name: None for name in singles},
        "degrees": [{"quote": quote, "page": 1, "value": "Master"}], "amounts": amounts,
    }  # fmt: skip
    return {"message": {"content": json.dumps(output)}, "eval_count": 5}


@pytest.mark.parametrize(("second", "kept"), [("for Master students", ["Master"]), ("bịa lần nữa", [])])
def test_model_fixes_once_then_unproven_values_are_dropped(second, kept):
    bodies, answers = [], [reply("câu bịa"), reply(second)]

    def handler(request):
        bodies.append(json.loads(request.content))
        return httpx.Response(200, json=answers[len(bodies) - 1])

    item = {"scholarshipId": "s", "title": "T", "pages": [{"url": URL, "kind": "official", "text": PAGE}]}
    with httpx.Client(transport=httpx.MockTransport(handler), base_url="http://ollama") as client:
        row = extract_one(client, "m", item)
    assert len(bodies) == 2 and "câu trích không có nguyên văn" in bodies[1]["messages"][-1]["content"]
    assert row["kept"]["degrees"] == kept
    # Bỏ riêng số không có trong câu trích, giữ số còn lại của cùng trường
    assert [item["value"] for item in row["raw"]["amounts"]] == [10000, 50]
    assert [item["value"] for item in row["kept"]["amounts"]] == [10000]


def test_longest_values_the_schema_allows_can_be_reviewed():
    """Khuôn ép cho model không được rộng hơn khuôn lưu: từng làm hỏng cả lượt chạy trên Colab."""
    proof, limit = {"quote": "x" * MAX_QUOTE, "page": 1}, 300
    text, one = proof | {"text": "y" * limit}, {"value": 1, "scale": None, "appliesTo": ""}
    output = ModelOutput(
        degrees=[proof | {"value": "Master"}], deadlineStatus=proof | {"value": "announced"},
        deadlines=[proof | {"kind": "application", "date": "2027-06-30"}],
        eligibleForVietnam=proof | {"value": False}, minIelts=[proof | one], minGpa=[proof | one],
        amounts=[proof | {"value": 1, "unit": "GBP"}], cycle=text, fields=[text], eligibility=[text],
        requirements=[text], benefits=[text], applicationUrl="https://a.example", officialUrl="https://b.example",
    )  # fmt: skip
    raw, kept, issues = review(output, [{"url": URL, "text": PAGE}])
    assert raw.degrees == ["Master"] and raw.eligibleForVietnam is False
    assert kept == Extracted() and issues


def output_of(folder, run: str):
    return folder / f"pilotOutput-{run}-p{PROMPT_VERSION}.json"


def run_cli(tmp_path, monkeypatch, vram=100, broken=(), run="r1", model="m") -> list[str]:
    """Chạy lệnh enrich trên hai học bổng A, B với Ollama giả; trả tên các học bổng đã gửi cho model."""
    page = {"url": URL, "kind": "official", "text": PAGE}
    source, asked = tmp_path / "pilotInput.json", []
    source.write_text(
        json.dumps({"items": [{"scholarshipId": t, "title": t, "pages": [page]} for t in "AB"]})
    )

    def handler(request):
        if request.url.path == "/api/ps":
            return httpx.Response(200, json={"models": [{"name": model, "size": 100, "size_vram": vram}]})
        if request.url.path == "/api/generate":
            return httpx.Response(200, json={})
        title = json.loads(request.content)["messages"][1]["content"].split("\n")[0][-1]
        asked.append(title)
        if title in broken:
            raise httpx.ReadTimeout("quá giờ")
        return httpx.Response(200, json=reply("for Master students"))

    real = httpx.Client
    monkeypatch.setattr(cli.httpx, "Client", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    try:
        cli.run(Namespace(input=source, outDir=tmp_path, run=run, model=model, ollama="http://ollama"))
    finally:
        monkeypatch.undo()
    return asked


def test_one_failure_keeps_the_rest_and_a_rerun_resumes(tmp_path, monkeypatch):
    with pytest.raises(SystemExit, match="1 học bổng lỗi"):
        run_cli(tmp_path, monkeypatch, vram=100, broken={"A"})
    assert set(run_cli(tmp_path, monkeypatch, vram=100, broken=set())) == {"A"}
    saved = json.loads(output_of(tmp_path, "r1").read_text(encoding="utf-8"))["results"]
    assert {row["scholarshipId"] for row in saved} == {"A", "B"}


def test_stops_before_extracting_when_the_model_is_on_cpu(tmp_path, monkeypatch):
    with pytest.raises(SystemExit, match="GPU"):
        run_cli(tmp_path, monkeypatch, vram=0, broken=set())
    assert not output_of(tmp_path, "r1").exists()


def test_a_new_run_never_overwrites_an_old_one(tmp_path, monkeypatch):
    run_cli(tmp_path, monkeypatch, run="r1")
    before = output_of(tmp_path, "r1").read_bytes()
    run_cli(tmp_path, monkeypatch, run="r2", model="other")
    assert output_of(tmp_path, "r2").exists()
    with pytest.raises(SystemExit, match="đặt --run khác"):
        run_cli(tmp_path, monkeypatch, run="r1", model="other")
    assert output_of(tmp_path, "r1").read_bytes() == before


def test_score_file_has_counts_but_no_page_text(tmp_path, monkeypatch):
    run_cli(tmp_path, monkeypatch)
    answer = record().model_dump(mode="json") | {"deadlines": ["2027-06-30"]}
    (tmp_path / "answerKey.json").write_text(json.dumps({"answers": {"A": answer, "B": answer}}))
    monkeypatch.setattr(cli, "OUT", tmp_path)
    source = output_of(tmp_path, "r1")
    cli.score(Namespace(input=source, scoreDir=None))
    text = source.with_suffix(".score.json").read_text(encoding="utf-8")
    assert json.loads(text)["kept"]["degrees"]["correct"] == 2
    assert "Master students" not in text and URL not in text


def test_grade_counts_values():
    answer = {
        "degrees": ["Master", "PhD"], "deadlines": ["2027-06-30"], "deadlineStatus": "varies",
        "eligibleForVietnam": True, "minIelts": [], "minGpa": [],
        "amounts": [{"value": 10000, "unit": "GBP"}],
        "cycle": "2027-28", "applicationUrl": None, "skip": ["applicationUrl"],
    }  # fmt: skip
    cells = grade(record(), answer)
    assert cells["degrees"] == {"correct": 1, "wrong": 0, "missed": 1}
    assert cells["deadlineStatus"] == {"correct": 0, "wrong": 1, "missed": 1}
    assert cells["cycle"]["correct"] == 1 and "applicationUrl" not in cells
    table = total([cells])
    assert table["deadlines"]["precision"] == 1 and table["minGpa"]["precision"] is None
    assert years("2026-27") == years("2026/2027")


def test_optional_values_neither_help_nor_hurt():
    answer = {
        "degrees": ["Master"], "deadlines": [], "deadlineStatus": "announced", "eligibleForVietnam": None,
        "minIelts": [{"value": 6.5}], "minGpa": [], "amounts": [], "cycle": "2027", "applicationUrl": None,
        "optional": {
            "deadlines": ["2027-06-30"], "cycle": ["2027-28"], "applicationUrl": ["https://apply.uni.edu/x/"],
            "amounts": [{"value": 10000, "unit": "GBP"}], "minIelts": [{"value": 6.5}],
        },
    }  # fmt: skip
    cells = grade(record(), answer)
    for name in ("deadlines", "applicationUrl", "amounts"):
        assert cells[name] == {"correct": 0, "wrong": 0, "missed": 0}
    assert cells["cycle"] == {"correct": 0, "wrong": 0, "missed": 1}
    # Vừa là đáp án vừa khai không tính thì vẫn là đáp án
    assert cells["minIelts"]["correct"] == 1
