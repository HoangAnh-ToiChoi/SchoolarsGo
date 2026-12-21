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
