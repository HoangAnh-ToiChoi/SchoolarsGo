import json

import httpx
import pytest

from scripts.warm_rank import BATCH, wait_ready, warm


def client(handler) -> httpx.Client:
    return httpx.Client(base_url="http://127.0.0.1:1", transport=httpx.MockTransport(handler))


def test_every_item_is_sent_once_with_the_key():
    bodies = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["x-internal-key"] == "k"
        bodies.append(json.loads(request.content))
        return httpx.Response(200, json={})

    items = [{"id": str(number)} for number in range(BATCH + 5)]
    warm(client(handler), "k", items)
    assert [item for body in bodies for item in body["items"]] == items
    assert all(body["profile"] == {} for body in bodies)


def test_an_error_answer_stops_the_run():
    with pytest.raises(httpx.HTTPStatusError):
        warm(client(lambda _: httpx.Response(503)), "k", [{"id": "1"}])


def test_waits_until_the_model_is_loaded():
    answers = iter([False, True])
    ranker = client(lambda _: httpx.Response(200, json={"model": "m-1", "ready": next(answers)}))
    assert wait_ready(ranker) == "m-1"
    with pytest.raises(SystemExit):
        wait_ready(client(lambda _: httpx.Response(200, json={"model": "m-1", "ready": False})), seconds=0)
