"""AC-11 đến AC-13: công cụ 3, với server /v1/rank giả."""

import pytest

from tests.acceptance.client import StdioServer, base_env, call, free_port
from tests.acceptance.rank_stub import BROKEN, KEY, MODEL, score_of
from tests.acceptance.seed import BY_ID, CANADA, sid

RECOMMEND = "recommendScholarships"
STUDENT = {
    "field": "data science",
    "targetDegree": "Master",
    "gpa": 8.0,
    "gpaScale": 10,
    "certificates": [{"type": "IELTS", "score": 7.0}],
}
DUTCH = {**STUDENT, "targetCountry": "Netherlands", "limit": 10}
CANADIAN = {**STUDENT, "targetCountry": "Canada", "limit": 10}
# Bản khu vực đi kèm khi hỏi Hà Lan, và bản đạt hoặc chưa rõ trong nước
SUITABLE = {sid(number) for number in (171, 173, 175, 176, 131, 132)}
# Trần 10 giây của một lượt, cộng thời gian đi lại của client
TURN_SECONDS = 10.5


def by_score(ids) -> list[str]:
    return sorted(ids, key=lambda item_id: (-score_of(item_id), item_id))


def by_deadline(ids: list[str]) -> list[tuple]:
    days = [BY_ID[item_id]["deadline"] for item_id in ids]
    return [(when is None, str(when)) for when in days]


def test_ac11_drops_fail_keeps_unknown_sorted_by_score(stdio, rank):
    outcome = stdio.one(RECOMMEND, **DUTCH)
    assert not outcome.is_error, outcome.text
    items = outcome.data["items"]
    assert outcome.ids() == by_score(SUITABLE)
    assert [item["score"] for item in items] == [score_of(item["id"]) for item in items]
    for item in items:
        assert len(item["reasons"]) <= 3
        assert item["checks"]
        assert "fail" not in {check["status"] for check in item["checks"]}
        assert item["state"] in ("open", "unknown")
    unknown = next(item for item in items if item["id"] == sid(173))
    assert {"gpa", "ielts"} <= {c["criterion"] for c in unknown["checks"] if c["status"] == "unknown"}
    assert outcome.data["model"] == MODEL
    assert outcome.data["rankedBy"] and outcome.data["rankedBy"] != "deadline"

    # Bản bị loại không được gửi đi chấm; request đúng hợp đồng
    assert set(rank.sent_ids()) == SUITABLE
    assert rank.problems == []


def test_ac11_region_rows_are_marked(stdio):
    items = stdio.one(RECOMMEND, **DUTCH).data["items"]
    assert {item["id"] for item in items if item["countryMatch"] == "region"} == {sid(131), sid(132)}


def test_ac11_default_limit_and_required_field(stdio):
    default, missing = stdio.run(
        (RECOMMEND, {**STUDENT, "targetCountry": "Canada"}), (RECOMMEND, {"targetCountry": "Canada"})
    )
    assert len(default.data["items"]) == 5
    assert missing.is_error


def test_ac12_more_than_200_candidates_are_all_scored(stdio, rank):
    outcome = stdio.one(RECOMMEND, **CANADIAN)
    assert not outcome.is_error, outcome.text
    everyone = {item["id"] for item in CANADA} | {sid(132)}
    sent = rank.sent_ids()
    assert len(everyone) > 200
    assert set(sent) == everyone
    assert len(sent) == len(everyone), "có học bổng bị chấm hai lần"
    assert rank.problems == []
    assert outcome.ids() == by_score(everyone)[:10]


def assert_fallback(outcome, seconds: float = TURN_SECONDS) -> None:
    assert not outcome.is_error, outcome.text
    assert outcome.seconds < seconds
    assert outcome.data["rankedBy"] == "deadline"
    assert outcome.data["notes"], "thiếu lời báo trong notes"
    order = by_deadline(outcome.ids())
    assert order == sorted(order), "phải xếp theo hạn gần nhất, bản chưa rõ hạn đứng cuối"


def test_ac13_rank_service_is_down(reader, tmp_path):
    server = StdioServer(base_env(reader, f"http://127.0.0.1:{free_port()}", KEY), tmp_path)
    outcome = server.one(RECOMMEND, **DUTCH)
    assert_fallback(outcome)
    assert set(outcome.ids()) == SUITABLE


@pytest.mark.parametrize("key", [None, ""])
def test_ac13_without_rank_key(reader, rank, tmp_path, key):
    env = base_env(reader, rank.url, KEY)
    env.pop("RANK_KEY")
    if key is not None:
        env["RANK_KEY"] = key
    recommend, search = StdioServer(env, tmp_path).run(
        (RECOMMEND, DUTCH), ("searchScholarships", {"country": "Netherlands"})
    )
    assert_fallback(recommend)
    assert set(recommend.ids()) == SUITABLE
    assert not search.is_error and search.ids()


def test_ac13_rank_service_answers_wrong(stdio, rank):
    """Mọi kiểu trả sai trên cùng một server: hỏng lần trước không được ảnh hưởng lần sau."""

    async def work(client):
        outcomes = {}
        for mode in (*BROKEN, "ok"):
            rank.mode = mode
            outcomes[mode] = await call(client, RECOMMEND, DUTCH)
        return outcomes

    outcomes = stdio.session(work)
    recovered = outcomes.pop("ok")
    for mode, outcome in outcomes.items():
        assert outcome.data.get("rankedBy") == "deadline", mode
        assert_fallback(outcome)
        assert set(outcome.ids()) == SUITABLE, mode
    assert recovered.ids() == by_score(SUITABLE)


def test_ac13_one_broken_batch_drops_all_scores(stdio, rank):
    rank.mode, rank.broken_from = "http500", 1
    assert_fallback(stdio.one(RECOMMEND, **CANADIAN))
    assert len(rank.requests) >= 2


def test_ac13_rank_service_is_slow(stdio, rank):
    """Hai lô, lô nào cũng treo: tổng vẫn phải nằm trong trần của một lượt."""
    rank.delay = 30
    assert_fallback(stdio.one(RECOMMEND, **CANADIAN))
