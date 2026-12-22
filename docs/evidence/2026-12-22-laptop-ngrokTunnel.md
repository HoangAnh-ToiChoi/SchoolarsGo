# 2026-12-22 · Laptop · Tunnel ngrok domain tĩnh tới chatbot live

| Mục | Giá trị |
|---|---|
| Thời gian | 22/12/2026 09:55–10:00 giờ VN |
| Máy | MacBook (Apple Silicon, MPS), ngrok 3.39.16, gói free, domain tĩnh `*.ngrok-free.dev` |
| Commit chatbot | `feat/chatbotPart1` `aa72843` (`scripts/tunnel.sh`) · `CHATBOT_MODE=live`, sinh câu bằng Groq `openai/gpt-oss-20b`, RERANK=bge |
| Cách đo | `curl` + script ký HMAC đọc khóa qua config loader (không in khóa), gọi qua domain ngrok công khai |

## Kiểm bảo vệ (từ Internet vào)

| Request | Kết quả |
|---|---|
| `GET /health` | 200 `{"ok":true,"queueLength":0,"model":"openai/gpt-oss-20b"}` |
| `POST /v1/chat` không chữ ký | 401 |
| Chữ ký sai | 401 |
| `x-timestamp` lệch 10 phút | 401 |
| Body 3 MB, chữ ký sai | 413 (dừng đọc ở trần, không đọc hết body) |
| Chữ ký đúng, body sai schema | 400 |

## Một lượt chat có ký (SSE qua ngrok)

| Lượt | Câu hỏi | TTFT | Tổng | Sự kiện |
|---|---|---|---|---|
| 1 (lạnh, lần đầu nạp encoder + reranker lên MPS) | Chevening yêu cầu IELTS bao nhiêu? | 42.7 s | 43.9 s | mode, 4 step, token, sources, done |
| 2 (ấm) | Hạn nộp Chevening? | 2.4 s | 2.4 s | mode, 3 step, 6 token, sources, done |
| 3 (ấm) | Học bổng thạc sĩ ở Nhật Bản? | 2.0 s | 2.3 s | mode, 3 step, 257 token, sources, done |

Sự kiện đến dần qua ngrok (step cách nhau, token nối dần), không bị gom cục. Lượt đầu chậm do khởi động lạnh: nên gọi khởi động một lượt (warm-up) sau `serve` trước khi mở cho người dùng.
