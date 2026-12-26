import pytest

from chatbot.mcp.quota import SHARED, UNKNOWN, WINDOW_SECONDS, Quota, TooMany, caller_of


@pytest.mark.parametrize(
    ("values", "expected"),
    [
        (["203.0.113.7"], "203.0.113.7"),
        ([" 203.0.113.7 "], "203.0.113.7"),
        (["::ffff:203.0.113.7"], "203.0.113.7"),
        (["2001:db8:1:2::1"], "2001:db8:1:2::/64"),
        (["2001:DB8:1:2:ffff::9"], "2001:db8:1:2::/64"),
        (["2001:db8:1:3::1"], "2001:db8:1:3::/64"),
        (["160.79.104.0"], SHARED),
        (["160.79.111.255"], SHARED),
        (["::ffff:153.61.223.255"], SHARED),
        (["160.79.112.0"], "160.79.112.0"),
        (["153.61.224.0"], "153.61.224.0"),
        ([], UNKNOWN),
        ([""], UNKNOWN),
        (["203.0.113.7", "203.0.113.8"], UNKNOWN),
        (["160.79.104.10", "160.79.104.10"], UNKNOWN),
        (["160.79.104.10, 203.0.113.7"], UNKNOWN),
        (["203.0.113.7:443"], UNKNOWN),
        (["203.0.113.007"], UNKNOWN),
        (["x" * 5000], UNKNOWN),
    ],
)
def test_who_is_calling(values, expected):
    assert caller_of(values) == expected


class Clock:
    now = 100.0

    def __call__(self) -> float:
        return self.now


def accepted(quota: Quota, ip: str | None, times: int) -> int:
    count = 0
    for _ in range(times):
        try:
            quota.admit([ip] if ip else [])
            count += 1
        except TooMany as error:
            assert 1 <= error.seconds <= WINDOW_SECONDS
    return count


def test_one_ip_cannot_use_up_the_share_of_others():
    quota = Quota(calls=10, per_ip=3, clock=Clock())
    assert accepted(quota, "203.0.113.7", 500) == 3
    assert accepted(quota, None, 500) == 3
    assert accepted(quota, "160.79.104.10", 500) == 4
    assert accepted(quota, "203.0.113.8", 1) == 0


def test_calls_come_back_after_a_minute():
    clock = Clock()
    quota = Quota(calls=5, per_ip=2, clock=clock)
    assert accepted(quota, "203.0.113.7", 1) == 1
    clock.now += 30
    assert accepted(quota, "203.0.113.7", 5) == 1
    with pytest.raises(TooMany) as refused:
        quota.admit(["203.0.113.7"])
    assert refused.value.seconds == 30
    clock.now += 30
    assert accepted(quota, "203.0.113.7", 5) == 1


def test_memory_does_not_grow_with_the_number_of_ips():
    clock = Clock()
    quota = Quota(calls=20, per_ip=3, clock=clock)
    for number in range(20_000):
        clock.now += 0.01
        accepted(quota, f"2001:db8:{number:x}::1", 1)
        assert len(quota._accepted) <= 20
