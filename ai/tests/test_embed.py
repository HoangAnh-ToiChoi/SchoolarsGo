"""EmbedRanker với model giả: không cần tải model."""

import time
from concurrent.futures import ThreadPoolExecutor
from threading import Event, Lock

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.rankers import RANKERS
from app.rankers.embed import HIGH, LOW, EmbedRanker
from app.schemas import Item, Profile, RankRequest

np = pytest.importorskip("numpy", reason="chưa cài nhóm embed: uv sync --extra embed")


class FakeModel:
    """Mỗi chữ trong `AXES` là một chiều, nên cosine tính được bằng tay."""

    AXES = ("law", "data", "art")

    def __init__(self) -> None:
        self.lock = Lock()
        self.texts: list[str] = []
        self.running = self.peak = 0
        self.fail_after: int | None = None

    def encode(self, texts: list[str]):
        self.running += 1
        self.peak = max(self.peak, self.running)
        time.sleep(0.002)
        self.running -= 1
        if self.fail_after is not None and len(self.texts) >= self.fail_after:
            raise RuntimeError("dừng giữa chừng")
        self.texts += texts
        rows = [[float(axis in text) for axis in self.AXES] + [0.01] for text in texts]
        vectors = np.array(rows, dtype=np.float32)
        return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)


def ready_ranker(model: FakeModel) -> EmbedRanker:
    ranker = EmbedRanker(load=lambda: model)
    end = time.monotonic() + 5
    while not ranker.ready and time.monotonic() < end:
        time.sleep(0.001)
    return ranker


def request(texts: list[str], first: int = 0, **profile) -> RankRequest:
    items = [
        Item(id=f"{first + n:03d}", contentHash=f"h{first + n}", title=text, text=text)
        for n, text in enumerate(texts)
    ]
    profile = profile or {"target": {"field": "law"}}
    return RankRequest(profile=Profile(**profile), items=items, options={"limit": 200})


def test_scores_order_prefixes_and_reasons():
    model = FakeModel()
    response = ready_ranker(model).rank(request(["fine art", "law and data", "law"]))
    assert [result.id for result in response.results] == ["002", "001", "000"]
    assert [bool(result.reasons) for result in response.results] == [True, False, False]
    assert response.results[0].score == pytest.approx(1, abs=1e-3)
    assert response.results[1].score == pytest.approx((0.5**0.5 - LOW) / (HIGH - LOW), abs=1e-3)
    assert response.results[2].score == 0
    assert {text.split(" ")[0] for text in model.texts} == {"query:", "passage:"}
    assert sum(text.startswith("query: ") for text in model.texts) == 1


def test_empty_profile_scores_zero():
    response = ready_ranker(FakeModel()).rank(request(["law"], target={"field": " "}))
    assert response.results[0].score == 0


def test_cached_items_are_not_encoded_again():
    model = FakeModel()
    ranker = ready_ranker(model)
    texts = [f"law {n}" for n in range(40)]
    first = ranker.rank(request(texts))
    count = len(model.texts)
    assert ranker.rank(request(texts)) == first
    assert len(model.texts) == count + 1


def test_work_done_before_a_failure_is_kept():
    model = FakeModel()
    ranker = ready_ranker(model)
    model.fail_after = 33
    texts = [f"law {n:02d}" for n in range(64)]
    with pytest.raises(RuntimeError):
        ranker.rank(request(texts))
    model.fail_after = None
    ranker.rank(request(texts))
    passages = [text for text in model.texts if text.startswith("passage: ")]
    assert len(passages) == len(set(passages)) == 64


def test_parallel_requests_share_the_work_one_batch_at_a_time():
    model = FakeModel()
    ranker = ready_ranker(model)
    same = request([f"law {n:02d}" for n in range(48)])
    other = request([f"data {n:02d}" for n in range(48)], first=100)
    with ThreadPoolExecutor(6) as pool:
        answers = list(pool.map(ranker.rank, [same, other] * 3))
    assert answers[0] == answers[2] == answers[4] and answers[1] == answers[3]
    passages = [text for text in model.texts if text.startswith("passage: ")]
    assert len(passages) == len(set(passages)) == 96
    assert model.peak == 1


def test_not_ready_answers_503_in_contract_shape(monkeypatch, contract, headers):
    gate = Event()

    def slow_load() -> FakeModel:
        gate.wait(5)
        return FakeModel()

    monkeypatch.setitem(RANKERS, "embed", lambda: EmbedRanker(load=slow_load))
    client = TestClient(create_app(Settings(rank_key=headers["x-internal-key"], rank_model="embed")))
    assert client.get("/health").json()["ready"] is False
    for path, name in (("/v1/rank", "rankRequest.json"), ("/v1/similar", "similarRequest.json")):
        response = client.post(path, json=contract(name), headers=headers)
        assert response.status_code == 503
        assert response.json().keys() == {"error"} and response.json()["error"].keys() == {"code", "message"}

    gate.set()
    end = time.monotonic() + 5
    while not client.get("/health").json()["ready"] and time.monotonic() < end:
        time.sleep(0.01)
    assert client.post("/v1/rank", json=contract("rankRequest.json"), headers=headers).status_code == 200


def test_broken_model_keeps_the_service_alive(caplog):
    def broken() -> FakeModel:
        raise OSError("/duong/dan/rieng/model.onnx")

    ranker = EmbedRanker(load=broken)
    time.sleep(0.05)
    assert ranker.ready is False
    assert "OSError" in caplog.text and "/duong/dan" not in caplog.text
