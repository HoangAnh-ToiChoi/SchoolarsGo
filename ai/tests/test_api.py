import logging

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_rank_over_http_matches_contract(client, headers, contract):
    response = client.post("/v1/rank", json=contract("rankRequest.json"), headers=headers)
    assert response.status_code == 200
    assert response.json() == contract("rankResponse.json")


def test_similar_over_http_matches_contract(client, headers, contract):
    response = client.post("/v1/similar", json=contract("similarRequest.json"), headers=headers)
    assert response.status_code == 200
    assert response.json() == contract("similarResponse.json")


def test_explain_false_omits_reasons_key(client, headers, contract):
    payload = contract("rankRequest.json")
    payload["options"]["explain"] = False
    response = client.post("/v1/rank", json=payload, headers=headers)
    assert all("reasons" not in result for result in response.json()["results"])


def test_missing_key_matches_error_contract(client, contract):
    response = client.post("/v1/rank", json=contract("rankRequest.json"))
    assert response.status_code == 401
    assert response.json() == contract("errorUnauthorized.json")


def test_wrong_key_is_rejected(client, contract):
    wrong = {"x-internal-key": "sai"}
    response = client.post("/v1/similar", json=contract("similarRequest.json"), headers=wrong)
    assert response.status_code == 401


def test_non_ascii_key_is_rejected_not_crash(client, contract):
    # Gửi bytes UTF-8 như một client thật; httpx không tự mã hóa header ngoài ASCII
    non_ascii = {"x-internal-key": "khóa".encode()}
    response = client.post("/v1/rank", json=contract("rankRequest.json"), headers=non_ascii)
    assert response.status_code == 401


def test_invalid_body_matches_error_contract(client, headers, contract):
    response = client.post("/v1/rank", json={"items": "x"}, headers=headers)
    assert response.status_code == 400
    assert response.json() == contract("errorInvalidRequest.json")


def test_too_many_items_matches_error_contract(client, headers, contract):
    payload = contract("rankRequest.json")
    first = payload["items"][0]
    payload["items"] = [{**first, "id": f"id-{index}"} for index in range(201)]
    response = client.post("/v1/rank", json=payload, headers=headers)
    assert response.status_code == 413
    assert response.json() == contract("errorTooManyItems.json")


def test_too_many_candidates_is_rejected(client, headers, contract):
    payload = contract("similarRequest.json")
    first = payload["candidates"][0]
    payload["candidates"] = [{**first, "id": f"id-{index}"} for index in range(201)]
    response = client.post("/v1/similar", json=payload, headers=headers)
    assert response.status_code == 413


def test_body_over_limit_is_rejected(headers, contract):
    small = TestClient(create_app(Settings(rank_key="test-key", rank_model="mock", max_body_bytes=100)))
    json_headers = {**headers, "content-type": "application/json"}
    response = small.post("/v1/rank", content=b"x" * 101, headers=json_headers)
    assert response.status_code == 413
    assert response.json()["error"]["code"] == contract("errorPayloadTooLarge.json")["error"]["code"]


def chunks(*parts: bytes):
    # Generator: httpx gửi Transfer-Encoding: chunked, không có Content-Length
    yield from parts


def small_client() -> TestClient:
    return TestClient(create_app(Settings(rank_key="test-key", rank_model="mock", max_body_bytes=100)))


def test_chunked_body_over_limit_is_rejected(headers, contract):
    json_headers = {**headers, "content-type": "application/json"}
    response = small_client().post("/v1/rank", content=chunks(b"x" * 60, b"x" * 60), headers=json_headers)
    assert response.status_code == 413
    assert response.json() == {"error": {"code": "PAYLOAD_TOO_LARGE", "message": "Body vượt quá 100 byte"}}


def test_chunked_small_body_is_processed(headers):
    json_headers = {**headers, "content-type": "application/json"}
    body = b'{"items": "x"}'
    response = small_client().post("/v1/rank", content=chunks(body[:5], body[5:]), headers=json_headers)
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "INVALID_REQUEST"


def test_chunked_body_over_limit_is_413_even_without_key():
    response = small_client().post("/v1/rank", content=chunks(b"x" * 60, b"x" * 60))
    assert response.status_code == 413


def test_content_length_over_limit_is_413_even_without_key():
    response = small_client().post("/v1/rank", content=b"x" * 101)
    assert response.status_code == 413


def test_unknown_route_uses_error_format(client):
    response = client.get("/khongCo")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "HTTP_404"


def test_log_has_request_id_but_no_profile_text(client, headers, contract, caplog):
    caplog.set_level(logging.INFO, logger="scholarsgo.ai")
    client.post("/v1/rank", json=contract("rankRequest.json"), headers=headers)
    assert "request_id=test-1" in caplog.text
    assert "backend" not in caplog.text
    assert "dữ liệu" not in caplog.text


def test_id_over_64_chars_is_invalid_request(client, headers, contract):
    payload = contract("rankRequest.json")
    payload["items"][0]["id"] = "a" * 65
    response = client.post("/v1/rank", json=payload, headers=headers)
    assert response.status_code == 400
    assert response.json() == contract("errorInvalidRequest.json")


def test_empty_or_long_content_hash_is_invalid_request(client, headers, contract):
    for bad in ("", "h" * 65):
        payload = contract("similarRequest.json")
        payload["candidates"][0]["contentHash"] = bad
        response = client.post("/v1/similar", json=payload, headers=headers)
        assert response.status_code == 400


def test_similar_drops_too_long_candidate(client, headers, contract):
    payload = contract("similarRequest.json")
    long_one = {**payload["candidates"][0], "id": "dai", "text": "a " * 1500}
    payload["candidates"].append(long_one)
    response = client.post("/v1/similar", json=payload, headers=headers)
    ids = [result["id"] for result in response.json()["results"]]
    assert "dai" not in ids
    assert response.json() == contract("similarResponse.json")


def test_similar_with_unusable_base_item_returns_empty(client, headers, contract):
    payload = contract("similarRequest.json")
    payload["item"]["text"] = "  "
    response = client.post("/v1/similar", json=payload, headers=headers)
    assert response.status_code == 200
    assert response.json()["results"] == []


def logged_request_id(client, headers, caplog) -> str:
    caplog.set_level(logging.INFO, logger="scholarsgo.ai")
    client.get("/health", headers=headers)
    line = next(record.getMessage() for record in caplog.records if "request_id=" in record.getMessage())
    return line.split("request_id=", 1)[1]


def test_request_id_is_sanitized_in_log(client, caplog):
    dirty = {"x-request-id": "ab c\td;\x1b[0m-9._"}
    assert logged_request_id(client, dirty, caplog) == "abcd0m-9._"


def test_request_id_is_truncated_to_64_chars(client, caplog):
    assert logged_request_id(client, {"x-request-id": "a" * 500}, caplog) == "a" * 64


def test_request_id_empty_after_filter_gets_generated(client, caplog):
    generated = logged_request_id(client, {"x-request-id": "   ;;;"}, caplog)
    assert generated.isalnum()
    assert 0 < len(generated) <= 64
