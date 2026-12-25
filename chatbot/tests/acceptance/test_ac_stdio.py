"""AC-1 đến AC-6 và AC-8: công cụ 1 và 2 qua stdio, trên Postgres tạm."""

import json
import re
import subprocess
import sys
import threading
from datetime import date, datetime

from tests.acceptance.client import COMMAND, assert_clean_error, call, call_together, cards
from tests.acceptance.seed import FINLAND, ITALY, MANY, TODAY, day, sid

SEARCH, GET, RECOMMEND = "searchScholarships", "getScholarship", "recommendScholarships"
CARD_FIELDS = {
    "id", "title", "provider", "country", "countryMatch", "degree", "state", "deadline", "deadlineText",
    "sourceUrl", "dataUpdatedAt",
}  # fmt: skip
LABELS = {"pass": "đạt", "fail": "thiếu", "unknown": "chưa rõ"}


def ids(*numbers: int) -> set[str]:
    return {sid(number) for number in numbers}


def germany(**filters) -> tuple[str, dict]:
    return SEARCH, {"country": "Germany", "limit": 10, **filters}


def checks_of(outcome) -> dict[str, dict]:
    assert not outcome.is_error, outcome.text
    return {check["criterion"]: check for check in outcome.data["eligibility"]["checks"]}


# --- AC-1 ---


def test_ac1_lists_tools_with_read_only_hint(stdio):
    async def work(client):
        return (await client.list_tools()).tools

    tools = {tool.name: tool for tool in stdio.session(work)}
    assert {SEARCH, GET} <= set(tools) <= {SEARCH, GET, RECOMMEND}
    for tool in tools.values():
        assert tool.annotations and tool.annotations.read_only_hint is True, tool.name
        assert tool.description, tool.name


def test_ac1_stdout_has_only_mcp_messages(env, tmp_path):
    """Đọc thẳng stdout của tiến trình, không qua SDK: SDK có thể lặng lẽ bỏ dòng rác."""
    hello = {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "t", "version": "1"}}
    messages = [
        {"id": 1, "method": "initialize", "params": hello},
        {"method": "notifications/initialized"},
        {"id": 2, "method": "tools/list"},
        {"id": 3, "method": "tools/call", "params": {"name": SEARCH, "arguments": {"country": "Germany"}}},
        # Lỗi cũng không được in ra stdout
        {"id": 4, "method": "tools/call", "params": {"name": SEARCH, "arguments": {"limit": "x"}}},
    ]
    with (tmp_path / "raw.log").open("w") as errors:
        process = subprocess.Popen(
            [sys.executable, *COMMAND],
            env=env,
            cwd=tmp_path,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=errors,
            text=True,
        )
    guard = threading.Timer(30, process.kill)
    guard.start()
    lines, waiting = [], {1, 2, 3, 4}
    try:
        for message in messages:
            process.stdin.write(json.dumps({"jsonrpc": "2.0", **message}) + "\n")
            process.stdin.flush()
            # Lần lượt từng lời gọi, như client thật: chờ trả lời rồi mới gửi tiếp
            while message.get("id") in waiting and (line := process.stdout.readline()):
                lines.append(line)
                waiting.discard(json.loads(line).get("id"))
    except BrokenPipeError:
        pass
    finally:
        rest, _ = process.communicate(timeout=10)
        guard.cancel()
    assert not waiting, f"không trả lời {waiting}: {(tmp_path / 'raw.log').read_text()[-400:]}"
    for line in [*lines, *rest.splitlines()]:
        assert json.loads(line)["jsonrpc"] == "2.0", line


# --- AC-2, AC-4 ---


def test_ac2_each_filter_and_combination(stdio):
    cases = [
        (germany(), ids(101, 102, 103, 104, 105)),
        # Cột nhiều bậc được tách, "Any" khớp mọi bậc
        (germany(degree="Master"), ids(101, 103, 105)),
        (germany(degree="Bachelor"), ids(102, 103, 105)),
        (germany(degree="PhD"), ids(104, 105)),
        (germany(gpa=3.2), ids(101, 102, 103, 105)),
        (germany(gpa=2.4), ids(102, 103)),
        # Cùng điểm 3.2 ở thang khác
        (germany(gpa=4, gpaScale=5), ids(101, 102, 103, 105)),
        (germany(gpa=8, gpaScale=10), ids(101, 102, 103, 105)),
        (germany(gpa=80, gpaScale=100), ids(101, 102, 103, 105)),
        (germany(ielts=6.5), ids(101, 102, 103, 105)),
        (germany(ielts=5.5), ids(103, 105)),
        # Hai đầu khoảng đều tính; có khoảng ngày thì bản không có hạn bị bỏ
        (germany(deadlineTo=day(60).isoformat()), ids(101, 102)),
        (germany(deadlineFrom=day(60).isoformat()), ids(102, 103, 104)),
        (germany(deadlineFrom=day(31).isoformat(), deadlineTo=day(119).isoformat()), ids(102, 103)),
        (germany(degree="Master", gpa=3.2, ielts=6.5), ids(101, 103, 105)),
        (germany(degree="Bachelor", ielts=6.0, deadlineTo=day(70).isoformat()), ids(102)),
        (germany(degree="PhD", gpa=3.0), ids(105)),
    ]
    outcomes = stdio.run(*(call for call, _ in cases))
    for ((_, filters), expected), outcome in zip(cases, outcomes, strict=True):
        assert not outcome.is_error, (filters, outcome.text)
        assert set(outcome.exact_ids()) == expected, filters


def test_ac2_country_aliases_give_same_result(stdio):
    names = ("United Kingdom", "UK", "Anh", "uk", "anh")
    outcomes = stdio.run(*((SEARCH, {"country": name, "limit": 10}) for name in names))
    assert set(outcomes[0].exact_ids()) == ids(111, 112)
    for name, outcome in zip(names, outcomes, strict=True):
        assert outcome.data["items"] == outcomes[0].data["items"], name


def test_ac2_region_rows_fill_after_exact_country(stdio):
    wide, narrow, japan = stdio.run(
        (SEARCH, {"country": "UK", "limit": 10}),
        (SEARCH, {"country": "UK", "limit": 2}),
        (SEARCH, {"country": "Japan", "limit": 10}),
    )
    matches = [item["countryMatch"] for item in wide.data["items"]]
    assert matches == ["exact", "exact", "region", "region"]
    assert set(wide.ids()[2:]) == ids(131, 132)
    # Đếm cả bản khu vực, kể cả khi không còn chỗ để hiện
    assert wide.data["total"] == narrow.data["total"] == 4
    # Hết chỗ thì không lấy bản khu vực
    assert set(narrow.ids()) == ids(111, 112)
    # Nước ngoài châu Âu: bản "Europe" không liên quan
    assert set(japan.ids()) == ids(132)


def test_ac2_limit_and_total(stdio):
    default, one = stdio.run((SEARCH, {"country": "Canada"}), (SEARCH, {"country": "Canada", "limit": 1}))
    assert len(default.data["items"]) == 5
    assert len(one.data["items"]) == 1
    # Mọi bản khớp, gồm bản khu vực ("International")
    assert one.data["total"] == default.data["total"] == MANY + 1


def test_ac2_impossible_input_is_rejected(stdio):
    bad = [
        {"degree": "Diploma"},
        {"gpa": 11, "gpaScale": 10},
        {"gpa": -1},
        {"gpa": 3, "gpaScale": 7},
        {"ielts": 9.5},
        {"deadlineFrom": "2027-02-30"},
        {"deadlineFrom": "tháng sau"},
    ]
    for arguments, outcome in zip(bad, stdio.run(*((SEARCH, item) for item in bad)), strict=True):
        assert outcome.is_error, arguments


def test_ac4_unstated_scores_are_kept_last_and_named(stdio):
    gpa, ielts, both = stdio.run(germany(gpa=3.2), germany(ielts=6.5), germany(gpa=3.2, ielts=6.5))

    def split(outcome) -> list[tuple[str, set[str]]]:
        exact = [item for item in outcome.data["items"] if item["countryMatch"] == "exact"]
        return [(item["id"], set(item["unknownCriteria"])) for item in exact]

    assert {key for key, _ in split(gpa)[:2]} == ids(101, 105)
    assert {key for key, _ in split(gpa)[2:]} == ids(102, 103)
    assert dict(split(gpa)) == {sid(101): set(), sid(105): set(), sid(102): {"gpa"}, sid(103): {"gpa"}}
    assert {key for key, _ in split(ielts)[:2]} == ids(101, 102)
    assert dict(split(ielts))[sid(103)] == {"ielts"}
    # Ghi đủ cả hai và đạt thì đứng đầu
    assert split(both)[0] == (sid(101), set())
    assert dict(split(both))[sid(103)] == {"gpa", "ielts"}


# --- AC-3 ---


def test_ac3_only_open_or_unknown_in_vietnam_time(stdio):
    outcome = stdio.one(SEARCH, country="France", limit=10)
    states = {item["id"]: item["state"] for item in outcome.data["items"] if item["countryMatch"] == "exact"}
    assert states == {sid(121): "open", sid(122): "open", sid(125): "unknown"}
    assert sid(133) not in outcome.ids()


# --- AC-5 ---


def test_ac5_get_by_id_and_by_name(stdio):
    by_id, by_name, lower = stdio.run(
        (GET, {"id": sid(141)}),
        (GET, {"name": "Bocconi Merit Award"}),
        (GET, {"name": "bocconi merit award"}),
    )
    for outcome in (by_id, by_name, lower):
        assert outcome.data["scholarship"]["id"] == sid(141)
        assert not outcome.data.get("candidates")
        # Không gửi hồ sơ thì không xét điều kiện
        assert not outcome.data.get("eligibility")


def test_ac5_ambiguous_name_returns_candidates(stdio):
    two, many = stdio.run((GET, {"name": "Bologna Study Grant"}), (GET, {"name": "Helsinki Research Grant"}))
    assert not two.data.get("scholarship")
    assert {item["id"] for item in two.data["candidates"]} == {item["id"] for item in ITALY[1:]}
    assert not many.data.get("scholarship")
    assert len(many.data["candidates"]) == 5
    assert {item["id"] for item in many.data["candidates"]} <= {item["id"] for item in FINLAND}


def assert_not_found(stdio, asked: list[dict]) -> None:
    for arguments, outcome in zip(asked, stdio.run(*((GET, item) for item in asked)), strict=True):
        assert not outcome.data.get("scholarship"), arguments
        assert not outcome.data.get("candidates"), arguments
        assert "không tìm thấy" in outcome.text.lower(), (arguments, outcome.text)


def test_ac5_missing_scholarship_is_reported(stdio):
    # "Bolzano" gần giống "Bologna Study Grant" nhưng không có trong dữ liệu
    names = ("Zorblax Moonbase Fellowship", "Bolzano Study Grant")
    unknown_ids = (sid(999_999), "khong-phai-uuid")
    assert_not_found(stdio, [*({"name": name} for name in names), *({"id": key} for key in unknown_ids)])


def test_ac5_disabled_scholarship_is_not_found(stdio):
    assert_not_found(stdio, [{"id": sid(124)}, {"name": "Rhone Award"}])


def test_ac5_needs_exactly_one_of_id_and_name(stdio):
    for outcome in stdio.run((GET, {}), (GET, {"id": sid(141), "name": "Bocconi Merit Award"})):
        assert_clean_error(outcome)


def test_ac5_closed_scholarship_is_still_viewable(stdio):
    closed, no_date, past_round = stdio.run(*((GET, {"id": sid(number)}) for number in (123, 126, 127)))
    assert closed.data["scholarship"]["state"] == "closed"
    assert no_date.data["scholarship"]["state"] == "reopening"
    assert past_round.data["scholarship"]["state"] == "reopening"


# --- AC-6 ---


def test_ac6_pass_fail_and_label(stdio):
    good = {"gpa": 8.5, "gpaScale": 10, "certificates": [{"type": "TOEFL iBT", "score": 100}]}
    weak = {"gpa": 3.0, "certificates": [{"type": "IELTS", "score": 7}], "targetDegree": "Bachelor"}
    passed, failed = stdio.run(
        (GET, {"id": sid(101), "profile": {**good, "targetDegree": "Master"}}),
        (GET, {"id": sid(104), "profile": weak}),
    )
    checks = checks_of(passed)
    assert {name: check["status"] for name, check in checks.items()} == {
        "degree": "pass",
        "gpa": "pass",
        "ielts": "pass",
        "nationality": "unknown",
        "maxAge": "unknown",
    }
    assert checks["gpa"]["need"] == "3.0/4" and checks["gpa"]["have"] == "3.4/4"
    assert checks["ielts"]["have"] == "7.0 (quy đổi từ TOEFL iBT 100)"
    # Quốc tịch và tuổi luôn chưa rõ nên không bao giờ kết luận "đủ điều kiện", và phải nói vì sao
    assert passed.data["eligibility"]["overall"] == "unknown"
    notes = " ".join(passed.data["notes"]).lower()
    assert "quốc tịch" in notes and "tuổi" in notes

    checks = checks_of(failed)
    assert [checks[name]["status"] for name in ("degree", "gpa", "ielts")] == ["fail"] * 3
    assert failed.data["eligibility"]["overall"] == "ineligible"
    for outcome in (passed, failed):
        for check in checks_of(outcome).values():
            # Spec chưa đặt tên trường của nhãn: chỉ cần nhãn đúng nằm trong tiêu chí đó
            shown = [str(value).lower() for value in check.values()]
            assert LABELS[check["status"]] in shown, check


def test_ac6_missing_data_is_unknown_never_fail(stdio):
    low = {"gpa": 0.5, "certificates": [{"type": "IELTS", "score": 1}], "targetDegree": "PhD"}
    outcomes = stdio.run(
        # Học bổng không ghi GPA, IELTS
        (GET, {"id": sid(103), "profile": low}),
        # Người hỏi thiếu từng phần
        (GET, {"id": sid(104), "profile": {"targetDegree": "PhD"}}),
        (GET, {"id": sid(104), "profile": {"gpa": 3.9}}),
        # Chứng chỉ không quy đổi được
        (GET, {"id": sid(104), "profile": {"certificates": [{"type": "constructor", "score": 7}]}}),
        (GET, {"id": sid(104), "profile": {"certificates": [{"type": "TOEFL", "score": 5}]}}),
    )
    unstated, no_scores, only_gpa, *odd = [checks_of(outcome) for outcome in outcomes]
    assert (unstated["gpa"]["status"], unstated["ielts"]["status"]) == ("unknown", "unknown")
    assert (no_scores["gpa"]["status"], no_scores["ielts"]["status"]) == ("unknown", "unknown")
    assert (only_gpa["degree"]["status"], only_gpa["ielts"]["status"]) == ("unknown", "unknown")
    assert [checks["ielts"]["status"] for checks in odd] == ["unknown", "unknown"]


def test_ac6_multi_degree_column_is_split(stdio):
    targets = ("Bachelor", "Master", "PhD")
    calls = [(GET, {"id": sid(103), "profile": {"targetDegree": target}}) for target in targets]
    statuses = [checks_of(outcome)["degree"]["status"] for outcome in stdio.run(*calls)]
    assert statuses == ["pass", "pass", "fail"]


# --- AC-8 ---


def assert_card(card: dict) -> None:
    assert CARD_FIELDS <= card.keys(), f"thiếu trường {CARD_FIELDS - card.keys()}"
    assert re.match(r"https?://[^/\s]+\.[^/\s]+", card["sourceUrl"] or ""), card["sourceUrl"]
    assert datetime.fromisoformat(card["dataUpdatedAt"].replace("Z", "+00:00")).date() <= TODAY
    assert card["state"] in ("open", "unknown", "reopening", "closed")
    if card["deadline"] is None:
        assert card["deadlineText"].strip(), card["id"]
    else:
        assert date.fromisoformat(card["deadline"]).isoformat() == card["deadline"]


def test_ac8_every_scholarship_has_source_date_and_deadline(stdio):
    countries = ("Germany", "France", "UK", "Sweden", "Canada")
    outcomes = stdio.run(
        *((SEARCH, {"country": country, "limit": 10}) for country in countries),
        *((GET, {"id": sid(number)}) for number in (101, 105, 123, 126, 127, 164)),
        (GET, {"name": "Bologna Study Grant"}),
        (RECOMMEND, {"field": "data science", "targetCountry": "Sweden", "limit": 10}),
    )
    for outcome in outcomes:
        found = list(cards(outcome.data))
        assert found, outcome.text[:200]
        for card in found:
            assert_card(card)
        assert outcome.data["dataNotice"]


def test_ac8_source_url_is_first_valid_link(stdio):
    search, recommend, vasa = stdio.run(
        (SEARCH, {"country": "Sweden", "limit": 10}),
        (RECOMMEND, {"field": "data science", "targetCountry": "Sweden", "limit": 10}),
        (GET, {"id": sid(161)}),
    )
    expected = {
        sid(161): "https://example.org/vasa",
        # Có cả public_url nhưng source_url đứng trước
        sid(164): "https://example.org/scholarships/164",
        sid(165): "https://example.org/kalmar",
    }
    for outcome in (search, recommend):
        items = [item for item in outcome.data["items"] if item["countryMatch"] == "exact"]
        assert {item["id"]: item["sourceUrl"] for item in items} == expected
    assert vasa.data["scholarship"]["sourceUrl"] == expected[sid(161)]
    # Bản không có link hợp lệ cũng không được đếm: 3 bản Thụy Điển, 2 bản khu vực
    assert search.data["total"] == 5


def test_ac8_scholarship_without_valid_link_is_not_found(stdio):
    assert_not_found(stdio, [{"id": sid(162)}, {"id": sid(163)}, {"name": "Malmo Award"}])


def test_ac8_country_match_is_null_when_country_is_not_asked(stdio):
    outcomes = stdio.run(
        (SEARCH, {"degree": "Master"}),
        (GET, {"id": sid(101)}),
        (GET, {"name": "Bologna Study Grant"}),
        (RECOMMEND, {"field": "data science"}),
    )
    for outcome in outcomes:
        found = list(cards(outcome.data))
        assert found, outcome.text[:200]
        assert {card["countryMatch"] for card in found} == {None}


# --- Trần của mục 4.5 khi chạy stdio (mục 4.7) ---


def test_ac21_stdio_has_no_rate_limit(stdio):
    """Hơn cả trần theo IP (30) lẫn trần chung (120) của HTTP."""
    outcomes = stdio.run(*[(SEARCH, {"country": "Germany", "limit": 1})] * 130)
    assert not [outcome.text for outcome in outcomes if outcome.is_error]
    assert sum(outcome.seconds for outcome in outcomes) < 60, "chạy quá một phút thì chưa thử được trần"


def test_ac21_stdio_keeps_other_limits(stdio, rank):
    rank.delay = 0.5
    ranked = (RECOMMEND, {"field": "data science", "targetCountry": "Netherlands"})
    long = (GET, {"id": sid(191)})

    async def work(client):
        return await call(client, *long), await call_together(client, [ranked] * 30)

    big, outcomes = stdio.session(work)
    assert not big.is_error and big.size <= 40_000
    refused = [outcome for outcome in outcomes if outcome.is_error]
    assert rank.peak <= 4
    assert refused and len(outcomes) - len(refused) >= 24
    for outcome in refused:
        assert_clean_error(outcome)
