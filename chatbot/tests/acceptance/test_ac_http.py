"""AC-18, AC-19, AC-21, AC-22: chạy HTTP trên loopback. Phần qua URL tunnel kiểm tay (README.md)."""

import json
import shutil
import subprocess

import httpx
import pytest

from tests.acceptance import postgres
from tests.acceptance.client import assert_clean_error, base_env, run_command
from tests.acceptance.rank_stub import KEY
from tests.acceptance.seed import sid

SEARCH, GET, RECOMMEND = "searchScholarships", "getScholarship", "recommendScholarships"
CHEAP = (SEARCH, {"country": "Germany", "limit": 1})
RANKED = (RECOMMEND, {"field": "data science", "targetCountry": "Netherlands"})
JSON_HEADERS = {"accept": "application/json, text/event-stream", "content-type": "application/json"}
# https://platform.claude.com/docs/en/api/ip-addresses, mục Outbound, đọc ngày 2026-12-25. Có HAI dải
ANTHROPIC_IPS = ("160.79.104.10", "153.61.216.10")
OTHER_IP, ANOTHER_IP = "203.0.113.7", "203.0.113.8"
MAX_CHARS = 40_000


def assert_still_serving(server, ip: str | None = None) -> None:
    outcome = server.run(CHEAP, ip=ip)[0]
    assert not outcome.is_error, outcome.text


def assert_retry_later(outcomes) -> None:
    for outcome in outcomes:
        assert_clean_error(outcome)
        assert "thử lại" in outcome.text.lower(), outcome.text


# --- AC-18 ---


def test_ac18_real_client_calls_all_three_tools_without_key(http):
    async def names(client):
        return {tool.name for tool in (await client.list_tools()).tools}

    assert http.session(names) == {SEARCH, GET, RECOMMEND}
    search, get, recommend = http.run(CHEAP, (GET, {"id": sid(101)}), RANKED)
    assert search.ids() and recommend.ids()
    assert get.data["scholarship"]["id"] == sid(101)


def test_ac18_answers_plain_json_without_session(http):
    """Quick tunnel không hỗ trợ SSE: phải trả JSON một lần, không giữ phiên."""
    params = {
        "protocolVersion": "2025-06-18",
        "capabilities": {},
        "clientInfo": {"name": "t", "version": "1"},
    }
    body = {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": params}
    response = httpx.post(http.url, json=body, headers=JSON_HEADERS, timeout=10)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/json")
    assert "mcp-session-id" not in response.headers


# --- AC-19 ---


def test_ac19_listens_on_loopback_only(http):
    if shutil.which("lsof"):
        command = ["lsof", "-nP", "-a", f"-iTCP:{http.port}", "-sTCP:LISTEN", "-Fn"]
        shown = subprocess.run(command, capture_output=True, text=True, timeout=20).stdout
        addresses = [line[1:] for line in shown.splitlines() if line.startswith("n")]
    elif shutil.which("ss"):
        command = ["ss", "-Hltn", f"sport = :{http.port}"]
        shown = subprocess.run(command, capture_output=True, text=True, timeout=20).stdout
        addresses = [line.split()[3] for line in shown.splitlines()]
    else:
        pytest.skip("máy không có lsof hay ss để xem địa chỉ đang nghe")
    assert addresses == [f"127.0.0.1:{http.port}"]


def test_ac19_only_mcp_path_exists(http):
    paths = (
        "/",
        "/health",
        "/docs",
        "/openapi.json",
        "/sse",
        "/messages/",
        "/v1/rank",
        "/v1/chat",
        "/metrics",
    )
    for path in paths:
        for method in ("GET", "POST"):
            assert httpx.request(method, http.origin + path, timeout=10).status_code == 404, (method, path)


def test_ac19_foreign_host_header_is_refused(http):
    body = {"jsonrpc": "2.0", "id": 1, "method": "tools/list"}
    headers = {**JSON_HEADERS, "host": "attacker.example"}
    response = httpx.post(http.url, json=body, headers=headers, timeout=10)
    assert 400 <= response.status_code < 500


@pytest.mark.parametrize(
    "url", ["http://rank.invalid:8001", "http://127.0.0.1.rank.invalid", "http://127.0.0.1@rank.invalid"]
)
def test_ac19_rank_url_must_be_loopback(tmp_path, url):
    # Cổng 1 không có gì nghe: server phải dừng vì RANK_URL trước khi cần tới Postgres
    env = base_env("postgresql://nobody@127.0.0.1:1/none", url, KEY)
    try:
        done = run_command(env, tmp_path, "--http", "--port", "8010")
    except subprocess.TimeoutExpired:
        pytest.fail("RANK_URL ngoài loopback mà server vẫn chạy")
    assert done.returncode != 0
    assert "RANK_URL" in done.stderr


# --- AC-21 ---


@pytest.mark.parametrize("chunked", [False, True])
def test_ac21_body_over_64_kb(http, chunked):
    params = {"name": SEARCH, "arguments": {"country": "x" * 70_000}}
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": params}).encode()
    # Chunked: không có Content-Length để tin
    content = iter([body[:40_000], body[40_000:]]) if chunked else body
    response = httpx.post(http.url, content=content, headers=JSON_HEADERS, timeout=10)
    assert response.status_code == 413
    assert len(response.text) <= 500
    assert_still_serving(http)


def test_ac21_input_over_limits(http):
    long = "x" * 201
    certificate = {"type": "IELTS", "score": 7}
    too_big = [
        (SEARCH, {"country": long}),
        (GET, {"name": long}),
        (GET, {"id": long}),
        (GET, {"id": sid(101), "profile": {"certificates": [certificate] * 6}}),
        (GET, {"id": sid(101), "profile": {"certificates": [{"type": long, "score": 7}]}}),
        (RECOMMEND, {"field": long}),
        (RECOMMEND, {"field": "law", "targetCountry": long}),
        (RECOMMEND, {"field": "law", "certificates": [certificate] * 6}),
        (SEARCH, {"limit": 11}),
        (RECOMMEND, {"field": "law", "limit": 11}),
        (SEARCH, {"limit": 0}),
    ]
    allowed = [
        (SEARCH, {"country": "x" * 200}),
        (GET, {"id": sid(101), "profile": {"certificates": [certificate] * 5}}),
    ]
    outcomes = http.run(*too_big, *allowed)
    for (name, arguments), outcome in zip(too_big, outcomes, strict=False):
        assert outcome.is_error, (name, str(arguments)[:80])
        assert_clean_error(outcome)
    assert [outcome.is_error for outcome in outcomes[len(too_big) :]] == [False, False]


def test_ac21_result_size(http):
    outcomes = http.run(
        (GET, {"id": sid(191)}),
        (SEARCH, {"country": "Poland", "limit": 10}),
        (RECOMMEND, {"field": "data science", "targetCountry": "Poland", "limit": 10}),
    )
    for outcome in outcomes:
        # Cắt bớt cho vừa, không trả lỗi: người hỏi vẫn cần câu trả lời
        assert not outcome.is_error, outcome.text[:200]
        assert outcome.size <= MAX_CHARS
        assert outcome.data["dataNotice"]
    assert outcomes[0].data["scholarship"]["id"] == sid(191)
    assert outcomes[1].data["items"] and outcomes[2].data["items"]


def test_ac21_slow_sql_is_cut(http):
    with postgres.admin() as connection, connection.transaction():
        connection.execute("LOCK TABLE v2.scholarships IN ACCESS EXCLUSIVE MODE")
        outcome = http.run(CHEAP)[0]
    assert_clean_error(outcome)
    # Câu SQL tối đa 3 giây; cho thêm phần đi lại
    assert outcome.seconds < 5
    assert_still_serving(http)


def test_ac21_waiting_turns_give_up_after_5_seconds(http, rank):
    rank.delay = 4
    outcomes = http.together([RANKED] * 12, ANTHROPIC_IPS[0])
    refused = [outcome for outcome in outcomes if outcome.is_error]
    assert 1 <= len(refused) <= 8
    assert_retry_later(refused)
    assert max(outcome.seconds for outcome in refused) < 6.5
    assert max(outcome.seconds for outcome in outcomes) < 11
    assert rank.peak <= 4
    rank.delay = 0
    assert_still_serving(http, ANTHROPIC_IPS[0])


def test_ac21_rate_limit_per_ip(http):
    outcomes = http.run(*[CHEAP] * 40, ip=OTHER_IP)
    refused = [outcome for outcome in outcomes if outcome.is_error]
    # Chỉ đếm lượt gọi công cụ: bắt tay và liệt kê công cụ không tính
    assert len(outcomes) - len(refused) == 30
    assert_retry_later(refused)
    assert_still_serving(http, ANOTHER_IP)


def test_ac21_rate_limit_for_whole_server(http):
    outcomes = http.run(*[CHEAP] * 135, ip=ANTHROPIC_IPS[0])
    refused = [outcome for outcome in outcomes if outcome.is_error]
    assert len(outcomes) - len(refused) == 120
    assert_retry_later(refused)
    assert http.process.poll() is None


# --- AC-22 ---


@pytest.mark.parametrize("ip", ANTHROPIC_IPS)
def test_ac22_40_calls_at_once_from_anthropic(http, rank, ip):
    rank.delay = 0.5
    outcomes = http.together([RANKED] * 40, ip)
    refused = [outcome for outcome in outcomes if outcome.is_error]
    assert rank.peak <= 4
    # 4 lượt chạy và 20 lượt chờ (chờ tối đa khoảng 3 giây) đều phải xong; phần thừa bị từ chối ngay
    assert len(outcomes) - len(refused) >= 24
    assert refused, "hàng chờ không có trần"
    assert_retry_later(refused)

    # Đã quá 30 lượt trong một phút mà vẫn được phục vụ: không bị chặn theo IP
    rank.delay = 0
    assert [outcome.is_error for outcome in http.run(*[CHEAP] * 10, ip=ip)] == [False] * 10
