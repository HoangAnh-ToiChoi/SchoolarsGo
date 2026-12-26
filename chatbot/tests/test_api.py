import asyncio
import json
import re

import httpx
import pytest
from fastapi.testclient import TestClient

from chatbot.llm.client import LlmLimited
from chatbot.schemas.events import EVENT_NAMES
from tests.conftest import CONTRACTS, NOW, make_app, signed_headers

SSE_BLOCK = re.compile(r"event: (\w+)\ndata: (.+)\n\n")


def contract_text(name: str) -> str:
    return (CONTRACTS / name).read_text(encoding="utf-8")


async def post_chat(app, body: bytes) -> httpx.Response:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://chatbot") as client:
        return await client.post("/v1/chat", content=body, headers=signed_headers(body))


@pytest.fixture
def request_body() -> bytes:
    return (CONTRACTS / "chatRequest.json").read_bytes()


def test_health_matches_contract_without_signature():
    with TestClient(make_app()) as client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == json.loads(contract_text("health.json"))


@pytest.mark.anyio
async def test_chat_streams_ai_contract(request_body):
    response = await post_chat(make_app(), request_body)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    assert response.text == contract_text("sse.ai.txt")


@pytest.mark.anyio
async def test_error_mid_stream_matches_error_contract(request_body):
    async def broken_understand(request):
        raise RuntimeError("Ollama ngắt")

    app = make_app(understand=broken_understand)
    response = await post_chat(app, request_body)
    assert response.status_code == 200
    assert response.text == contract_text("sse.error.txt")
    assert len(app.state.queue) == 0


@pytest.mark.anyio
async def test_llm_limit_matches_limited_contract(request_body):
    async def limited_understand(request):
        raise LlmLimited(864)

    app = make_app(understand=limited_understand)
    response = await post_chat(app, request_body)
    assert response.text == contract_text("sse.limited.txt")
    assert len(app.state.queue) == 0


@pytest.mark.anyio
async def test_llm_limit_while_answering_uses_the_same_code(request_body):
    async def limited_complete(request, docs):
        raise LlmLimited(864)
        yield ""

    response = await post_chat(make_app(complete=limited_complete), request_body)
    assert "event: token" not in response.text
    assert response.text.endswith(contract_text("sse.limited.txt").split("\n\n")[-2] + "\n\n")


@pytest.mark.anyio
async def test_waiting_request_matches_queue_contract(monkeypatch):
    app = make_app()
    queue = app.state.queue
    busy = queue.join()
    reached_queue = asyncio.Event()
    original_wait = queue.wait_turn

    async def wait_turn(ticket, on_wait):
        def notify(position):
            on_wait(position)
            reached_queue.set()

        await original_wait(ticket, notify)

    monkeypatch.setattr(queue, "wait_turn", wait_turn)
    task = asyncio.create_task(post_chat(app, json.dumps({"message": "chào bạn"}).encode()))
    await asyncio.wait_for(reached_queue.wait(), timeout=5)
    await queue.leave(busy)
    response = await asyncio.wait_for(task, timeout=5)
    assert response.text == contract_text("sse.queue.txt")


@pytest.mark.parametrize(
    "name", ["sse.ai.txt", "sse.basic.txt", "sse.queue.txt", "sse.error.txt", "sse.limited.txt"]
)
def test_contract_files_use_known_events_only(name):
    text = contract_text(name)
    blocks = SSE_BLOCK.findall(text)
    assert "".join(f"event: {e}\ndata: {d}\n\n" for e, d in blocks) == text
    assert {event for event, _ in blocks} <= set(EVENT_NAMES)
    assert blocks[0][0] == "mode"
    for _, data in blocks:
        json.loads(data)


def test_queue_full_returns_503(request_body):
    app = make_app()
    for _ in range(4):
        app.state.queue.join()
    with TestClient(app) as client:
        response = client.post("/v1/chat", content=request_body, headers=signed_headers(request_body))
    assert response.status_code == 503
    assert response.json() == {"error": {"code": "CHATBOT_QUEUE_FULL", "message": "Hàng đợi đã đầy"}}


def bad_headers_cases(body: bytes) -> list[dict]:
    good = signed_headers(body)
    return [
        {},
        {**good, "x-signature": "0" * 64},
        {**good, "x-signature": b"ch\xe9-k\xfd"},  # ký tự ngoài ASCII (latin-1)
        {**good, "x-user-id": "u-2"},
        signed_headers(body, key="khoa-khac"),
        signed_headers(body, timestamp=NOW - 61),
        signed_headers(body, timestamp=NOW + 61),
        {**good, "x-timestamp": "abc"},
        signed_headers(body, user_id="u" * 65),
    ]


@pytest.mark.parametrize("case", range(9))
def test_bad_or_stale_signature_returns_401(request_body, case):
    headers = bad_headers_cases(request_body)[case]
    with TestClient(make_app()) as client:
        response = client.post("/v1/chat", content=request_body, headers=headers)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"


def test_signature_within_60_seconds_is_accepted(request_body):
    with TestClient(make_app()) as client:
        headers = signed_headers(request_body, timestamp=NOW - 60)
        response = client.post("/v1/chat", content=request_body, headers=headers)
    assert response.status_code == 200


def test_tampered_body_returns_401(request_body):
    headers = signed_headers(request_body)
    tampered = request_body.replace(b"Chevening", b"Fulbright")
    with TestClient(make_app()) as client:
        response = client.post("/v1/chat", content=tampered, headers=headers)
    assert response.status_code == 401


@pytest.mark.parametrize("body", [b"{", b'{"message": ""}', b'{"history": []}'])
def test_invalid_body_returns_400(body):
    with TestClient(make_app()) as client:
        response = client.post("/v1/chat", content=body, headers=signed_headers(body))
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "INVALID_REQUEST"


def test_oversized_body_returns_413():
    body = b'{"message": "' + b"x" * 70_000 + b'"}'
    with TestClient(make_app()) as client:
        response = client.post("/v1/chat", content=body, headers=signed_headers(body))
    assert response.status_code == 413


def test_chunked_oversized_body_returns_413():
    body = b'{"message": "' + b"x" * 70_000 + b'"}'

    def chunks():
        for start in range(0, len(body), 8192):
            yield body[start : start + 8192]

    with TestClient(make_app()) as client:
        response = client.post("/v1/chat", content=chunks(), headers=signed_headers(body))
    assert response.status_code == 413


def test_non_numeric_content_length_returns_413_not_500():
    body = b'{"message": "hi"}'
    headers = {**signed_headers(body), "content-length": "abc"}
    with TestClient(make_app()) as client:
        response = client.post("/v1/chat", content=body, headers=headers)
    assert response.status_code in (400, 413)


def test_missing_signature_rejected_before_reading_body():
    def exploding_stream():
        raise AssertionError("không được đọc body khi thiếu chữ ký")
        yield b""

    with TestClient(make_app()) as client:
        response = client.post(
            "/v1/chat", content=exploding_stream(), headers={"content-type": "application/json"}
        )
    assert response.status_code == 401
