# 2026-12-22 · Laptop · So 3 cấu hình rerank (A bge 20 ứng viên · B none · C bge 8 ứng viên) — **dừng giữa chừng**

| Mục | Giá trị |
|---|---|
| Thời gian | 22/12/2026 10:35–11:15 giờ VN (máy vừa khởi động lại lúc ~10:30, load average 68 → 4) |
| Máy | MacBook M2 **8 GB**, swap động (2 GB lúc bắt đầu → 12 GB lúc dừng) |
| Chatbot | `feat/chatbotPart1` `e24cd86` (thêm `RERANK_CANDIDATES`, mặc định 0 = tất cả ~20, giữ hành vi cũ) · live · bge-m3 + bge-reranker-v2-m3 trên MPS · Groq `openai/gpt-oss-20b` |
| Cấu hình | chỉ đổi biến môi trường của lệnh (`RERANK`, `RERANK_CANDIDATES`, `CHAT_VARIANT`), không sửa `.env` |
| Lý do dừng | Cần RAM cho việc khác trên máy: dừng theo yêu cầu khi đang đo cấu hình A; **B và C chưa đo** |

## Cấu hình

| | RERANK | RERANK_CANDIDATES | Trạng thái |
|---|---|---|---|
| A | bge | 0 (cả ~20 ứng viên RRF) | Đo một phần |
| B | none (giữ thứ tự RRF + bộ lọc) | — | Chưa đo |
| C | bge | 8 | Chưa đo (setting đã có, có test) |

## Cách đo

1. **Qua HTTP** (`/v1/chat` có ký, 127.0.0.1:8002): 1 lượt khởi động + 9 câu trong phạm vi của `eval/smokeQueries.txt`; ghi TTFT, thời điểm `step`, nguồn; `turn_metrics` (biến thể `rerankA`) cho `rag` (encode + Qdrant) và `rerank`; RSS / `phys_footprint` đỉnh của tiến trình serve; `vm_stat` Swapouts trước / sau.
2. **Riêng truy xuất + rerank** (không qua understand / Groq, không bộ lọc, giống `smokeSearch` lần 21/12): để mỗi câu đều đi qua rerank và chấm top-3 như lần trước.

## Kết quả A (bge, ~20 ứng viên)

### Qua HTTP

Bước `understand` định tuyến 7/9 câu sang **SQL** (không encode, không rerank): bộ câu thử này phần lớn không đo được rerank qua API.

| Lần chạy | Câu RAG | `rag` (encode + Qdrant) | `rerank` | TTFT câu RAG | TTFT câu SQL | Groq 429 |
|---|---|---|---|---|---|---|
| 1 (không nghỉ giữa lượt) | 1 (RTP là gì) | 5,9 s | 12,9 s | 28,2 s | 1,6–24,0 s (kéo dài do chờ 429) | 15 lần |
| 2 (nghỉ 25 s giữa lượt) | 2 (RTP là gì · lãnh đạo toàn cầu) | 10,0 s · 109,6 s | 77,9 s · 182,4 s | 93,7 s · 297,7 s | 1,8–3,9 s (p50 2,5 s) | 0 |

Lần 2, cả 9 câu: TTFT p50 2,7 s, p95 ~298 s (do 2 câu RAG). Tiến trình serve: footprint đỉnh 5,1 GB, RSS chỉ ~0,1–1,4 GB (phần còn lại ở swap); Swapouts +3 475 341 trang 16 KB (~53 GB ghi ra swap) trong 9 câu; swap cả máy 4,8 → 8,9 GB.

### Riêng truy xuất + rerank (dừng sau 4/9 câu vòng 1)

| Câu | encode + Qdrant | rerank | Top-3 sau rerank | Đánh giá |
|---|---|---|---|---|
| học bổng thạc sĩ ở Thụy Điển | 41,2 s | 73,0 s | SI Global Professionals (keyInfo, summary) · KTH | Đúng |
| học bổng toàn phần ở Singapore | 29,9 s | 34,9 s | NUS · NTU Nanyang PhD ×2 | Đúng |
| học bổng nào chỉ cần IELTS 6.0 | 123,9 s | 75,4 s | Twente · KTH · Lund | Chưa chấm (chưa đối chiếu mức IELTS; câu con số nên đi SQL) |
| học bổng có hạn nộp tháng 1 năm 2027 | 55,3 s | 23,3 s | MINARET · Oxford 2027 · Oxford Pershing Square | Chưa chấm (chưa đối chiếu hạn nộp) |

Rerank p50 trên 4 câu này ~54 s, encode p50 ~48 s: không so được với số ấm sáng cùng ngày (TTFT 2,0–2,4 s) vì máy đang swap nặng.

## Ứng dụng chiếm RAM lúc đo (theo `top` cột MEM ≈ footprint)

Python chatbot serve (~5,1 GB) · **Ollama `llama-server` llama3.2 3B (~2,6–2,8 GB)**, do tiến trình nền claude-mem gọi liên tục, giữ model nạp suốt buổi (không tắt: không phải tiến trình của phiên đo) · Docker VM (~1,0 GB; Qdrant 260 MB, Postgres 28 MB) · Claude, VS Code (Code Helper), Chrome (mỗi tiến trình con 200–500 MB) · WindowServer.

## Nhận xét

- Số của A lần này **không đại diện** cho máy lúc rảnh: Ollama chiếm thêm ~2,7 GB cùng lúc với bge-m3 + reranker nên máy swap liên tục (encode 30–124 s, rerank 23–182 s mỗi câu). So với chẩn đoán buổi sáng (rerank 9–29 s), độ trễ tăng thêm vài lần chỉ vì thêm một model nạp sẵn.
- Groq free 429 khi gửi liền nhau (15 lần trong 10 lượt); nghỉ 25 s giữa lượt thì không còn 429. Thời gian chờ 429 nằm trong `understand` / `generate`, không cộng vào `rerank`.
- Qua API, bộ câu thử này chủ yếu đi nhánh SQL; muốn so rerank qua API cần bộ câu dạng hỏi nội dung (đi RAG), hoặc dùng cách đo riêng truy xuất + rerank như mục trên.
- Bộ câu nhỏ: chất lượng top-3 chỉ là tín hiệu ban đầu.

## Chưa đo và vì sao

- Cấu hình B (none) và C (bge, 8 ứng viên): dừng theo yêu cầu để nhường RAM.
- A riêng truy xuất + rerank: mới 4/9 câu, vòng 2 chưa chạy; chưa có RSS / swap đỉnh của lần chạy này (script chỉ ghi khi kết thúc).
- Chưa có khuyến nghị bằng số giữa A/B/C. Khuyến nghị tạm (chưa đổi mặc định): khi Ollama còn nạp model trên máy 8 GB thì **không** bật rerank bge; đo lại B và C khi máy rảnh (Ollama đã nhả model, đóng bớt app), cùng cách đo ở trên.

Chưa đổi mặc định: `.env` giữ cấu hình gốc, `RERANK_CANDIDATES` mặc định 0.
