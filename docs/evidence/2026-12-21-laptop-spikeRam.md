# 2026-12-21 · Laptop M2 · Spike RAM / độ trễ với Ollama (T9)

| Mục | Giá trị |
|---|---|
| Thời gian | lần 2: 22:08:53 – 22:57 giờ VN · chạy ~48 phút (lần 1 21:26–22:03 hỏng, xem Nhận xét) |
| Notebook / script | `python -m chatbot.cli spike` (`chatbot/chatbot/spike/`) · commit `d35008e` (nhánh feat/chatbotPart1) |
| Runtime | MacBook M2 8 GB · Ollama 0.40.13 (Metal, 100% GPU) · Docker: Qdrant v1.20.4 + Postgres 16 · app mở: Claude, VS Code, Docker Desktop, Cloudflare WARP (đã đóng Chrome trước lần 2) |
| Model | `qwen3:4b-instruct-2507-q4_K_M` (`0edcdef34593`) · `llama3.2:3b-instruct-q4_K_M` (`a80c4f17acd5`) · `gemma3:4b-it-q4_K_M` (`68ceab7e468a`) · encoder BAAI/bge-m3 @ `5617a9f61b02` (MPS fp16) |
| Dữ liệu | Qdrant `scholarsgo` 149 điểm (dataset `5e29b819`) · 10 câu `eval/smokeQueries.txt` |
| Tham số chính | 3 vòng × 10 câu, bỏ vòng 1 (20 lượt đo / model) · Qdrant hybrid top-5 · 6 lượt lịch sử giả · prompt ~1 850–2 080 token · `num_ctx` 4096 · tối đa 300 token ra · `OLLAMA_NUM_PARALLEL=1`, `MAX_LOADED_MODELS=1`, `FLASH_ATTENTION=1`, `KV_CACHE_TYPE=q8_0` · 3 cặp yêu cầu song song / model · lấy mẫu RAM mỗi 1 s |

## Ảnh

Không có ảnh Activity Monitor. Hai biểu đồ dưới vẽ từ CSV thật của lần chạy (`.data/spike-20261221-*-memory.csv`, `*.json`) bằng `diagrams/spikeCharts.py`.

### 1. Độ trễ theo model

![Độ trễ prefill, tới chữ đầu, sinh xong](diagrams/06-spikeTtft.png)

### 2. RAM và swap trong lúc đo (qwen3 → llama3.2 → gemma3)

![RAM Ollama, Python, swap](diagrams/07-spikeRam.png)

## Kết quả

Số giây; "tới chữ đầu" = encode + Qdrant + Ollama tới token đầu (cả lượt).

| Chỉ số | llama3.2 3b | qwen3 4b | gemma3 4b | Ngưỡng |
|---|---|---|---|---|
| Tới chữ đầu p50 / p95 | 5,22 / **6,91** | 8,29 / 19,50 | 33,45 / 45,22 | p95 ≤ 8 |
| Prefill (server) p50 / p95 | **3,81** / 4,68 | 4,32 / 5,91 | 9,65 / 14,40 | p50 ≤ 4 |
| Encode câu hỏi trong lượt p50 / p95 | 0,41 / 0,59 | 0,66 / 4,66 | 13,46 / 19,49 | — |
| Encode + Qdrant p95 | 0,65 | 5,36 | 20,69 | ≤ 0,3 |
| Tốc độ sinh (server) p50 | 20,3 tok/s | 18,7 tok/s | 14,1 tok/s | ≥ 10 |
| Sinh xong p50 / p95 | 8,9 / 24,2 | 15,4 / 30,4 | 28,5 / 48,3 | — |
| 300 token (quy đổi) | 19,5 | 23,0 | 39,5 | — |
| Token vào p50 / ra p50 | 1 848 / 86 | 1 918 / 153 | 1 905 / 155 | — |
| Model nạp (`ollama ps`) | 2,34 GB | 2,90 GB | 2,80 GB | — |
| RAM đỉnh Ollama (footprint) / Python | 1,09* / 2,41 GB | 2,26 / 2,22 GB | 5,45 / 2,45 GB | — |
| Swap tăng | +481 MB | +953 MB | **+4 453 MB** | < 1 024 MB |
| Memory pressure cao nhất / free thấp nhất | đỏ / 15 % | vàng / 9 % | đỏ / 7 % | không đỏ |
| 2 yêu cầu cùng lúc: người sau tới chữ đầu p50 | 15,5 (xếp hàng 3/3) | 35,2 (3/3) | 52,9 (3/3) | — |
| Lượt lỗi / quá hạn | 0 | 0 | 0 | 0 |
| **Kết luận** | **gần đạt** (trượt encode + Qdrant p95, pressure đỏ) | không đạt | không đạt | |

\* footprint của `llama-server` thấp hơn dung lượng `ollama ps` báo: một phần bộ nhớ Metal không tính vào footprint. Dùng cột "Model nạp" để so RAM model.

Encode riêng 1 câu (trước khi gọi LLM, không tranh GPU): p50 0,033–0,043 s. Nạp bge-m3: 10,5 s (68 s khi máy đang swap), Python +2,1–2,3 GB.

## Nhận xét

- **Chọn `llama3.2:3b-instruct-q4_K_M` cho Phần 2** nếu sinh local: là model duy nhất có tới chữ đầu p95 ≤ 8 s và prefill p50 ≤ 4 s, swap tăng < 0,5 GB. Câu trả lời ngắn hơn (86 token p50) và tiếng Việt cần kiểm bằng eval (Phần 3).
- **gemma3 4b không dùng được trên 8 GB:** Ollama đỉnh 5,4 GB, swap +4,4 GB, mọi bước chậm (encode câu hỏi 13 s vì tiến trình Python bị đẩy ra swap). Lần chạy 1 (21:26–22:03, còn Chrome mở) treo ở cặp song song của gemma3 tới `httpx.ReadTimeout`, mất toàn bộ số vì lệnh chỉ ghi file ở cuối; đã sửa: mỗi model một tiến trình, timeout ghi thành lỗi.
- **Encode câu hỏi tranh GPU với Ollama:** encode 1 câu riêng 0,03 s, nhưng trong lượt chat p95 0,6–20 s. Thứ tự cắt mục 8 không đủ; cần thêm: encode trên CPU khi Ollama đang sinh, hoặc encode câu hỏi trước khi gửi LLM (đã vậy) và giữ bge-m3 ở fp16 MPS nhưng không chạy song song.
- **Chưa đo reranker:** bge-reranker-v2-m3 (~2,3 GB) chưa nạp cùng lúc. Với llama3.2 tổng stack đã 3,6 GB + macOS + Docker và pressure lên đỏ, thêm reranker chắc chắn swap: Phần 2 nên bỏ rerank local (giữ thứ tự RRF) hoặc rerank trên CPU với ít ứng viên, đo lại.
- **Song song xếp hàng 3/3** đúng như `NUM_PARALLEL=1`: hàng đợi ≤ 3 người chờ (thiết kế) là cần thiết; người thứ hai chờ ~15 s với llama3.2.
- **Phương án Groq** (sinh qua `LLM_BASE_URL`, giữ encode + Qdrant local) giải quyết RAM và độ trễ; chưa đổi `.env`, cần người dùng duyệt.
- Chưa làm (phần còn lại của T9): thử SSE qua domain Vercel bằng route Express tạm, vì cần deploy backend.
