# 2026-12-21 · Laptop M2 · Pipeline live lần đầu (Phần 2, A7)

| Mục | Giá trị |
|---|---|
| Thời gian | 23:26–23:28 giờ VN · chạy ~4 phút (gồm nạp bge-m3) |
| Notebook / script | `python -m chatbot.cli smokeChat` · commit `36452b0` (nhánh feat/chatbotPart1) |
| Runtime | MacBook M2 8 GB · Ollama 0.40.13 · Docker Qdrant + Postgres (111 học bổng đã `syncDb`) |
| Model | sinh + understand: `llama3.2:3b-instruct-q4_K_M` (Ollama, `LLM_JSON_MODE=json_object`) · bge-m3 @ `5617a9f61b02` MPS · **không rerank** (`RERANK=none`) |
| Dữ liệu | Qdrant 149 điểm (dataset `5e29b819`) · 10 câu `smokeQueries.txt` + 3 cặp câu nối tiếp |
| Tham số chính | đồ thị LangGraph live: understand (JSON) → sql / rag (hybrid RRF 20 ứng viên → 5 đoạn) → generate stream; lịch sử 2 tin cho câu nối tiếp |

Không có ảnh; số liệu từ `.data/smokeChat-20261221-232756.json`.

## Kết quả

| Chỉ số (13 lượt) | p50 | max |
|---|---|---|
| understand | 3,9 s | 24,7 s (lượt đầu, nạp model) |
| rag (encode + Qdrant) | 1,5 s | 41,1 s (lượt đầu) |
| sql | 0,4 s | 0,7 s |
| Tới chữ đầu | 10,0 s | 69,4 s (lượt đầu) |
| Sinh (generate) | 9,4 s | 18,4 s |
| Cả lượt | 16,6 s | 82,2 s |
| Token vào / ra | 1 489 / 229 | |
| RAM cuối: Python / Ollama | 2,2 GB / 3,5 GB | |

Ý định: 11 rag, 2 sql (2 câu "hạn nộp"). Câu nối tiếp: "hạn nộp của học bổng đầu tiên" → sql, trả đúng ngày 15/01/2027 của học bổng ở lượt trước; "cái đó cần IELTS bao nhiêu" → trả lời có số; "còn điều kiện để nộp thì sao" → truy sai (ra visa guide, fellowship không liên quan).

## Nhận xét

- **Pipeline live chạy hết 13 lượt, không lỗi**, SQL + RAG + câu nối tiếp hoạt động. Chưa đạt mục tiêu độ trễ: understand bằng llama3.2 local mất 2–9 s (lượt ấm), tới chữ đầu p50 10 s > 8 s. Đúng với kết luận spike: sinh local chưa đủ nhanh, cần Groq (A7 lần 2, chờ khóa hợp lệ).
- **Phân loại ý định của model 3B yếu:** "cách nấu phở bò" ra `rag` thay vì `outOfScope` (câu trả lời vẫn nói không có thông tin), "học bổng nào chỉ cần IELTS 6.0" ra `rag` thay vì `sql`.
- **Dữ liệu bẩn lộ ra trong câu trả lời:** bản ghi "Australia Student Visa Guide 2026" (không phải học bổng) được trả làm học bổng IELTS 6.0 → cần lọc ở bước làm sạch / đánh dấu `needs_review`.
- Lượt đầu chậm vì nạp model (Ollama + MPS); `serve` nên chạy một câu khởi động khi bật.

## Lần 2 — Groq + reranker (23:38 giờ VN)

| Mục | Giá trị |
|---|---|
| Commit | `feat/chatbotPart1` sau `fix: gọi LLM chờ theo retry-after khi bị 429` |
| Model | understand + sinh: Groq `openai/gpt-oss-20b` (tài khoản không có `llama-3.3-70b-versatile`; có `gpt-oss-120b`, `gpt-oss-20b`, `qwen/qwen3.8-27b`) · bge-m3 MPS · **bge-reranker-v2-m3** @ `953dc6f6f85a` MPS fp16 (`RERANK=bge`) |
| Chuẩn bị | Đã gỡ gemma3 4b + qwen3 4b khỏi Ollama theo duyệt của người dùng (đĩa trống 4,6 → 10 GB, sau tải reranker 8 GB); Ollama không nạp model trong lần này |

| Chỉ số (13 lượt) | p50 | min | max |
|---|---|---|---|
| understand (Groq, JSON) | 8,4 s | 0,7 s | 15,7 s |
| sql | 0,04 s | 0,03 s | 0,13 s |
| rag (encode + Qdrant) | 2,8 s | 0,9 s | 4,9 s |
| rerank 20 cặp | 3,0 s | 2,8 s | 13,1 s (lần đầu nạp model) |
| Tới chữ đầu | 16,5 s | **1,7 s** | 28,1 s |
| Token vào / ra mỗi lượt | 3 137 / 1 210 | | |
| RAM Python: bge-m3 / + reranker | 2,16 GB / **5,0 GB** | | |

- **3 lượt đầu (chưa bị giới hạn) tới chữ đầu 1,7–2,2 s** — đạt mục tiêu ≤ 8 s rất xa. Từ lượt 4, gói Groq miễn phí trả **429** (giới hạn token / phút): `gpt-oss-20b` sinh ~1 200 token ra mỗi lượt (gồm token suy luận) nên chạm trần nhanh; client chờ theo `retry-after` (đã thêm) nên không lỗi nhưng độ trễ đội lên 8–28 s. Cần: tắt / giảm suy luận (`reasoning_effort: low`), giới hạn `max_tokens`, hoặc model không suy luận; với nhiều người thử cần gói trả phí.
- **Phân loại ý định tốt hơn hẳn 3B local:** "cách nấu phở bò" → `outOfScope` (câu mẫu, không truy xuất); câu nối tiếp "hạn nộp của học bổng đầu tiên" → `sql`, trả đúng 15/01/2027 kèm [1]. Model hay dùng SQL hơn RAG (8/13 lượt).
- **Reranker chiếm ~2,9 GB:** Python 5,0 GB khi có cả bge-m3 + reranker. Chỉ chạy được khi không nạp model Ollama (sinh ở Groq), đúng như quyết định.
- Vẫn thấy dữ liệu bẩn (fellowship, khóa học lẫn trong kết quả "học bổng"); câu "cái đó cần IELTS bao nhiêu" truy sai học bổng → cần đưa `scholarshipId` của lượt trước vào lịch sử (Express gửi kèm nguồn) ở Đợt B.

## Lần 3 — giảm token suy luận, lọc dữ liệu, nguồn cho câu nối tiếp (23:46 giờ VN)

Thay đổi trước khi chạy (feat/chatbotPart1 `358f124`, `4ab4c99`): `LLM_REASONING_EFFORT=low`, `LLM_MAX_TOKENS=700`; lọc 4 bản ghi không phải học bổng (visa guide ×2, khóa học, quỹ) → Qdrant 141 chunk, Postgres 107 dòng; sự kiện `sources` kèm `scholarshipId`, history gửi lại nguồn lượt trước. Cùng Groq `openai/gpt-oss-20b` + reranker bge.

| Chỉ số (13 lượt) | Lần 2 | Lần 3 |
|---|---|---|
| Token ra mỗi lượt p50 | 1 210 | **367** |
| Token vào mỗi lượt p50 | 3 137 | 2 818 |
| Tới chữ đầu: 3 lượt đầu | 1,7–2,2 s | **1,2–1,6 s** |
| Tới chữ đầu p50 (cả 13 lượt) | 16,5 s | 13,2 s |
| RAM Python (bge-m3 + reranker) | 5,0 GB | 5,1 GB |

- Vẫn bị 429 từ lượt 4: mỗi lượt gọi Groq 2 lần (understand + sinh) với ~3k token vào, gói free nhanh chạm trần token / phút. Khi không bị giới hạn, một lượt mất ~1,3–1,9 s. Với nhiều người thử cần gói trả phí hoặc gộp / rút prompt.
- Câu nối tiếp "còn điều kiện để nộp thì sao?" giờ truy đúng học bổng RTP (lần 2 ra visa guide). "cái đó cần IELTS bao nhiêu?" sau lượt liệt kê nhiều học bổng vẫn mơ hồ → không lọc (đúng thiết kế: không chắc thì null).
