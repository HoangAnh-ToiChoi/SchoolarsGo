from app.cache import VectorCache


def test_cache_computes_once_per_key():
    cache = VectorCache(capacity=2)
    calls = []

    def compute():
        calls.append(1)
        return "vector"

    assert cache.get_or_compute(("a", "h1"), compute) == "vector"
    assert cache.get_or_compute(("a", "h1"), compute) == "vector"
    assert len(calls) == 1


def test_cache_recomputes_when_hash_changes():
    cache = VectorCache(capacity=2)
    assert cache.get_or_compute(("a", "h1"), lambda: 1) == 1
    assert cache.get_or_compute(("a", "h2"), lambda: 2) == 2


def test_cache_evicts_least_recently_used():
    cache = VectorCache(capacity=2)
    cache.get_or_compute(("a", "1"), lambda: 1)
    cache.get_or_compute(("b", "1"), lambda: 2)
    cache.get_or_compute(("a", "1"), lambda: 99)
    cache.get_or_compute(("c", "1"), lambda: 3)
    assert len(cache) == 2
    assert cache.get_or_compute(("a", "1"), lambda: 99) == 1
    assert cache.get_or_compute(("b", "1"), lambda: 42) == 42
