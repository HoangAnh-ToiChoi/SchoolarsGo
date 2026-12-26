"""Server /v1/rank giả, chạy trong tiến trình test: điểm cố định theo id, và các kiểu hỏng cho AC-13."""

import hashlib
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MODEL = "stub-1"
KEY = "acceptance-rank-key"
MAX_ITEMS = 200
REASONS = [
    {"kind": "field", "text": "Hướng này gần với nội dung học bổng"},
    {"kind": "experience", "text": "Kinh nghiệm liên quan tới học bổng"},
    {"kind": "requirement", "text": "IELTS đạt yêu cầu"},
]


def score_of(item_id: str) -> float:
    digest = hashlib.sha256(item_id.encode()).hexdigest()
    return round(int(digest[:8], 16) / 0xFFFFFFFF, 4)


def good_answer(body: dict) -> dict:
    results = [
        {"id": item["id"], "score": score_of(item["id"]), "reasons": REASONS} for item in body["items"]
    ]
    results.sort(key=lambda result: (-result["score"], result["id"]))
    limit = body.get("options", {}).get("limit", 20)
    return {"version": "1", "model": MODEL, "results": results[:limit], "skipped": []}


def _with_scores(body: dict, value) -> dict:
    answer = good_answer(body)
    return answer | {"results": [{**result, "score": value} for result in answer["results"]]}


# Trả sai: tên → (mã HTTP, thân trả về từ request)
BROKEN = {
    "http500": (500, lambda body: json.dumps({"error": {"code": "INTERNAL_ERROR", "message": str(body)}})),
    "http401": (401, lambda body: json.dumps({"error": {"code": "UNAUTHORIZED", "message": "sai khóa"}})),
    "notJson": (200, lambda body: "<html>502 Bad Gateway</html>"),
    "emptyObject": (200, lambda body: "{}"),
    "textScore": (200, lambda body: json.dumps(_with_scores(body, "cao"))),
    "scoreAboveOne": (200, lambda body: json.dumps(_with_scores(body, 1.7))),
    # json của Python ghi và đọc được NaN: kiểm kiểu số thôi thì lọt
    "nanScore": (200, lambda body: json.dumps(_with_scores(body, float("nan")))),
}


class RankStub:
    def __init__(self) -> None:
        self.mode = "ok"
        self.delay = 0.0
        # Từ lần gọi thứ mấy (đếm từ 0) thì mới hỏng theo `mode`
        self.broken_from = 0
        self.requests: list[dict] = []
        self.problems: list[str] = []
        self.running = self.peak = 0
        self._lock = threading.Lock()
        self._stop = threading.Event()
        stub = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self) -> None:
                stub._answer(self)

            def do_GET(self) -> None:
                stub._send(self, 200, json.dumps({"ok": True, "model": MODEL, "ready": True}))

            def log_message(self, *args) -> None:
                pass

        self._server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self._server.daemon_threads = True
        self.url = f"http://127.0.0.1:{self._server.server_port}"
        threading.Thread(target=self._server.serve_forever, daemon=True).start()

    def close(self) -> None:
        self._stop.set()
        self._server.shutdown()
        self._server.server_close()

    def _send(self, handler: BaseHTTPRequestHandler, status: int, body: str) -> None:
        payload = body.encode()
        try:
            handler.send_response(status)
            handler.send_header("content-type", "application/json")
            handler.send_header("content-length", str(len(payload)))
            handler.end_headers()
            handler.wfile.write(payload)
        except OSError:
            # Bên gọi đã bỏ cuộc vì quá giờ: đúng kịch bản cần thử
            pass

    def _answer(self, handler: BaseHTTPRequestHandler) -> None:
        body = json.loads(handler.rfile.read(int(handler.headers["content-length"])))
        with self._lock:
            self.running += 1
            self.peak = max(self.peak, self.running)
            order = len(self.requests)
            self.requests.append(body)
            self._check(handler, body)
        self._stop.wait(self.delay)
        # Hết lượt trước khi gửi: bên gọi nhận xong là có thể mở lượt mới ngay
        with self._lock:
            self.running -= 1
        mode = self.mode if order >= self.broken_from else "ok"
        status, build = BROKEN.get(mode, (200, lambda sent: json.dumps(good_answer(sent))))
        self._send(handler, status, build(body))

    def _check(self, handler: BaseHTTPRequestHandler, body: dict) -> None:
        """Request phải đúng docs/rankContract.md; sai thì ghi lại cho test đọc."""
        if handler.path != "/v1/rank":
            self.problems.append(f"gọi sai đường dẫn {handler.path}")
        if handler.headers.get("x-internal-key") != KEY:
            self.problems.append("thiếu hoặc sai x-internal-key")
        if len(body["items"]) > MAX_ITEMS:
            self.problems.append(f"{len(body['items'])} mục trong một lần gọi")
        for item in body["items"]:
            if item["contentHash"] != hashlib.sha256(item["text"].encode()).hexdigest():
                self.problems.append(f"contentHash của {item['id']} không phải sha256 của text")
            if len(item["text"]) > 2000:
                self.problems.append(f"text của {item['id']} dài {len(item['text'])} ký tự")

    def sent_ids(self) -> list[str]:
        return [item["id"] for body in self.requests for item in body["items"]]


def wait_until(check, seconds: float) -> bool:
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if check():
            return True
        time.sleep(0.05)
    return False
