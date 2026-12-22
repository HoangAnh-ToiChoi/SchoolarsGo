# 2026-12-22 · Laptop · Vì sao câu RAG chậm 15–50 s: thiếu RAM, không phải Groq

| Mục | Giá trị |
|---|---|
| Thời gian | 22/12/2026 ~10:25 giờ VN · vài phút |
| Máy | MacBook M2 **8 GB** · đã tắt web stack (Express, FE, Supabase local) và tunnel ngrok; còn Docker (Qdrant + Postgres chatbot), Chrome, VS Code, Claude |
| Chatbot | `feat/chatbotPart1` `d6d905e` · live · bge-m3 + bge-reranker-v2-m3 trên MPS · Groq `openai/gpt-oss-20b` |
| Cách đo | script ký HMAC gọi thẳng `127.0.0.1:8002/v1/chat`, ghi thời điểm từng sự kiện `step`; `vm_stat` Swapouts trước / sau mỗi câu |

| Câu | understand | retrieve (encode + Qdrant) | rerank | generate (Groq) → chữ đầu | TTFT | Swapouts tăng (trang 16 KB) |
|---|---|---|---|---|---|---|
| Chevening IELTS | 0,9 s | 14,5 s | 29,3 s | 1,5 s | 46,3 s | +262 116 (~4,0 GB) |
| Kỹ thuật ở Úc (intent sql, không encode) | 1,2 s | — | — | 0,9 s | 2,9 s | +11 984 |
| Điều kiện MEXT | 0,9 s | 17,7 s | 10,7 s | 2,2 s | 31,6 s | +127 316 (~2,0 GB) |
| Thạc sĩ toàn phần Hà Lan | 0,9 s | 2,1 s | 9,2 s | 2,3 s | 15,0 s | +54 708 |

Swap cả máy: 10,2 GB → 12,0 GB / 12,3 GB trong lúc đo. RSS tiến trình Python chỉ còn ~50 MB: trọng số bge-m3 và reranker
gần như đã bị đẩy ra swap, mỗi câu RAG phải nạp lại từ đĩa.

## Kết luận

- Phần chậm nằm ở **encode và rerank** (2–29 s), tỉ lệ với lượng swap mỗi câu. Groq chỉ chiếm 0,9–2,3 s, không có 429 trong lần đo.
- Câu đi đường SQL (không encode / rerank) luôn 1–3 s.
- Sáng cùng ngày, khi máy vừa khởi động lại chatbot và còn RAM, câu RAG ấm có TTFT 2,0–2,4 s (`2026-12-22-laptop-ngrokTunnel.md`).
- Nguyên nhân: máy 8 GB chạy cùng lúc Docker, Chrome, VS Code, Claude và 2 model ~2,5 GB → swap. Hướng xử lý (chưa làm): đóng bớt ứng dụng khi mở chatbot cho người dùng; hoặc bỏ rerank local (đã có trong đề xuất T9: "không rerank local"), hoặc rerank trên Groq/CPU nhẹ hơn; hoặc chạy chatbot trên máy ≥ 16 GB.
