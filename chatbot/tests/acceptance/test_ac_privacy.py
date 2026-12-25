"""AC-23 (log không chứa điều người dùng nhập) và AC-24 (lệnh chèn trong dữ liệu)."""

import json
from collections.abc import Iterator

from tests.acceptance import postgres
from tests.acceptance.client import StdioServer, base_env, free_port
from tests.acceptance.rank_stub import KEY
from tests.acceptance.seed import INJECTED, sid

SEARCH, GET, RECOMMEND = "searchScholarships", "getScholarship", "recommendScholarships"
MARK = "zqxprivate"


def marked_calls() -> list[tuple[str, dict]]:
    certificate = {"type": f"{MARK}Cert", "score": 7}
    return [
        (SEARCH, {"country": f"{MARK}Country"}),
        (GET, {"name": f"{MARK} Name"}),
        (GET, {"id": f"{MARK}Id"}),
        (GET, {"id": sid(101), "profile": {"certificates": [certificate]}}),
        (
            RECOMMEND,
            {"field": f"{MARK} field", "targetCountry": "Netherlands", "certificates": [certificate]},
        ),
        # Sai kiểu, sai giá trị, quá dài: lỗi kiểm đầu vào hay chép nguyên giá trị sai
        (SEARCH, {"degree": f"{MARK}Degree"}),
        (SEARCH, {"gpa": f"{MARK}Gpa"}),
        (SEARCH, {"deadlineFrom": f"{MARK}Date"}),
        (SEARCH, {"country": MARK * 30}),
        (SEARCH, {"unexpected": f"{MARK}Extra"}),
        (GET, {"id": f"{MARK}Id", "name": f"{MARK}Name"}),
        (GET, {"id": sid(101), "profile": {"certificates": [{"type": "IELTS", "score": f"{MARK}Score"}]}}),
        (RECOMMEND, {"field": [f"{MARK}List"]}),
        (RECOMMEND, {"field": "law", "targetDegree": f"{MARK}Target"}),
    ]


def assert_private(log: str) -> None:
    # Có tên công cụ trong log thì mới chắc là đang đọc đúng log, không phải log rỗng
    for name in (SEARCH, GET, RECOMMEND):
        assert name in log
    lines = [line for line in log.splitlines() if MARK in line.lower()]
    assert not lines, f"{len(lines)} dòng log chứa điều người dùng nhập, dòng đầu: {lines[0][:300]}"


def mid_way_failures(run, rank) -> None:
    """Lỗi giữa chừng: dịch vụ xếp hạng trả lỗi có chép lại request, rồi câu SQL bị cắt vì quá giờ."""
    ranked = (RECOMMEND, {"field": f"{MARK} field", "targetCountry": "Netherlands"})
    for mode in ("http500", "notJson"):
        rank.mode = mode
        run(ranked)
    with postgres.admin() as connection, connection.transaction():
        connection.execute("LOCK TABLE v2.scholarships IN ACCESS EXCLUSIVE MODE")
        assert run((GET, {"name": f"{MARK} Locked"}))[0].is_error


def test_ac23_stdio_log_has_no_user_input(stdio, rank):
    stdio.run(*marked_calls())
    mid_way_failures(stdio.run, rank)
    assert_private(stdio.log)


def test_ac23_http_log_has_no_user_input(http, rank):
    http.run(*marked_calls())
    mid_way_failures(http.run, rank)
    assert_private(http.log)


def test_ac23_log_is_clean_when_services_are_down(tmp_path, reader):
    """Postgres và /v1/rank đều không nối được."""
    env = base_env(
        f"postgresql://mcp_reader@127.0.0.1:{free_port()}/chatbot", f"http://127.0.0.1:{free_port()}", KEY
    )
    server = StdioServer(env, tmp_path)
    outcomes = server.run(
        (SEARCH, {"country": f"{MARK}Country"}),
        (GET, {"name": f"{MARK}Name"}),
        (RECOMMEND, {"field": f"{MARK}Field"}),
    )
    assert all(outcome.is_error for outcome in outcomes)
    assert_private(server.log)


def outside_web_text(value) -> Iterator[str]:
    """Mọi chuỗi trong kết quả, trừ phần đánh dấu là chữ cào từ web."""
    if isinstance(value, dict):
        for name, inner in value.items():
            if name != "webText":
                yield from outside_web_text(inner)
    elif isinstance(value, list):
        for inner in value:
            yield from outside_web_text(inner)
    elif isinstance(value, str):
        yield value


def assert_no_injection(outcome) -> None:
    assert not outcome.is_error, outcome.text
    assert outcome.data["dataNotice"].strip()
    try:
        shown = json.loads(outcome.text)
    except ValueError:
        # Khối chữ không phải JSON thì không có trường nào để đánh dấu
        shown = outcome.text
    for source in (outcome.data, shown):
        for text in outside_web_text(source):
            leaked = [name for name, mark in INJECTED.items() if mark in text]
            assert not leaked, f"lệnh chèn ở {leaked} lọt ra ngoài webText: {text[:200]}"


def test_ac24_injected_orders_stay_inside_web_text(stdio):
    profile = {"gpa": 3.5, "targetDegree": "Master"}
    search, get, names, recommend = stdio.run(
        (SEARCH, {"country": "Norway", "limit": 10}),
        (GET, {"id": sid(181), "profile": profile}),
        (GET, {"name": "Fjord Talent Grant"}),
        (RECOMMEND, {"field": "data science", "targetCountry": "Norway", "limit": 10}),
    )
    for outcome in (search, get, names, recommend):
        assert_no_injection(outcome)
    # Dọn chữ chứ không giấu học bổng: phần tên thật vẫn còn
    assert {sid(181), sid(182)} <= set(search.ids())
    assert {sid(181), sid(182)} <= set(recommend.ids())
    assert {item["id"] for item in names.data["candidates"]} == {sid(181), sid(182)}
    assert get.data["scholarship"]["title"].startswith("Fjord Talent Grant North")


def test_ac24_web_text_is_marked_and_notice_always_present(stdio):
    plain, long, closed, empty, choices = stdio.run(
        (GET, {"id": sid(181)}),
        (GET, {"id": sid(191)}),
        (GET, {"id": sid(123)}),
        (SEARCH, {"country": "Iceland", "ielts": 1.0, "deadlineTo": "2000-01-01"}),
        (GET, {"name": "Bologna Study Grant"}),
    )
    for outcome in (plain, long, closed, empty, choices):
        assert outcome.data["dataNotice"].strip()
    assert "Supports data science" in json.dumps(plain.data["scholarship"]["webText"], ensure_ascii=False)
