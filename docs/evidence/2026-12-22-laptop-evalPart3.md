# 2026-12-22 · Laptop · Benchmark Phần 3: so reranker trên dev (xong), eval đầy đủ (dừng vì hết lượt Groq)

| Mục | Giá trị |
|---|---|
| Thời gian | 22/12/2026 18:14 – 18:39 giờ VN |
| Notebook / script | `python -m chatbot.cli eval` (README chatbot, mục Eval) · code `bd36c7f` (đo truy xuất), `1d36c14` (kết quả dev tới lúc dừng) |
| Runtime | MacBook M2 8 GB, bge-m3 và reranker chạy ở hai lệnh riêng; Docker Qdrant + Postgres; chatbot `serve` vẫn mở (~5,1 GB, phần lớn ở swap) |
| Model | bge-m3 `5617a9f61b02` · bge-reranker-v2-m3 `953dc6f6f85a` · trả lời Groq `openai/gpt-oss-20b` (temperature 0,3) · giám khảo Groq `qwen/qwen3.8-27b` (temperature 0, khác họ model trả lời) |
| Dữ liệu | goldset 143 câu đã duyệt (dev 47, test 96), `6ffd3e7` · chỉ mục 136 chunk / 80 học bổng còn mở (ảnh chụp `corpus.json` trong thư mục kết quả) |
| Tham số chính | hybrid RRF k = 60, 20 ứng viên, giữ 5 đoạn; "hôm nay" cố định 22/12/2026 |

Ảnh: không chụp (lượt chạy trên Mac, số thô nằm trong `chatbot/eval/results/`).

## Kết quả 1: có / không reranker, dev, không gọi LLM (`results/devRaw`)

Truy bằng đúng câu người dùng gõ: không viết lại, không lọc, mọi câu đi nhánh RAG. 42 câu có học bổng đúng (47 trừ 5 câu ngoài phạm vi / không có dữ liệu / hết hạn).

| Cấu hình | hit@5 | MRR@10 | recall@5 |
|---|---|---|---|
| none (thứ tự RRF) | 85,7% (36/42) | 0,778 | 84,5% |
| bge, 20 ứng viên | 88,1% (37/42) | 0,800 | 88,1% |
| bge, 8 ứng viên | 85,7% (36/42) | 0,788 | 85,7% |

| Loại câu | Số câu | hit@5 none | hit@5 bge | MRR none | MRR bge |
|---|---|---|---|---|---|
| một học bổng | 18 | 94,4% | 100% | 0,917 | 1,000 |
| lai | 5 | 100% | 100% | 1,000 | 1,000 |
| so sánh | 5 | 100% | 100% | 1,000 | 1,000 |
| danh sách | 7 | 71,4% | 71,4% | 0,548 | 0,500 |
| nối tiếp (không viết lại) | 7 | 57,1% | 57,1% | 0,333 | 0,298 |

- bge hơn none đúng 1 câu ở hit@5 (g035); MRR tốt hơn 3 câu, kém hơn 4 câu (sign test p = 1,00): **chưa thấy khác biệt có ý nghĩa** trên 42 câu.
- Thời gian rerank 20 ứng viên: p50 3,1 s, lớn nhất 5,7 s; encode + Qdrant p50 0,08 s. Đo lúc máy vẫn swap (8–10,5 GB) nên số rerank có thể cao hơn máy rảnh. Swap ảnh hưởng thời gian, không ảnh hưởng thứ hạng.

## Kết quả 2: eval đầy đủ trên dev (`results/dev`), CHƯA XONG

| Bước | Xong |
|---|---|
| understand | 22/47 |
| retrieve + rerank | 15/47 |
| trả lời, giám khảo | 1/47 |

Chưa đủ để công bố hit@5, faithfulness, tỉ lệ từ chối và độ trễ của cả hệ thống. **Test chưa chạy câu nào.**

- Groq (header trả về, 22/12): 100 lượt gọi / ngày / model, 8000 token / phút. Mỗi câu cần tối đa 2 lượt `gpt-oss-20b`; hồi 1 lượt mỗi 14,4 phút.
- Kiểm giám khảo bằng 12 câu trả lời biết nhãn (đúng, cố ý sai, từ chối): bản 1 khớp 11/12 (g015 trả danh sách khẳng định rỗng), sửa prompt chấm, bản 2 khớp 12/12 (`results/judgeCheck.json`). Prompt được sửa theo chính bộ 12 câu này nên 12/12 không phải ước lượng độc lập.

## Lỗi đã thấy trên dev

| Câu | Hiện tượng | Nguyên nhân (đã kiểm trong code + dữ liệu) |
|---|---|---|
| g015 (Uppsala Global) | Đi nhánh SQL, trả 5 học bổng khác | `search_query` không lọc được theo tên, chỉ theo nước / bậc / hạn / điểm: lấy 5 học bổng Thụy Điển + International có hạn gần nhất |
| g019 (GKS với KOICA, tiến sĩ) | Không có học bổng đúng trong ứng viên | LLM lọc `degree = PhD`, cột `degree` của cả hai là Master dù học bổng nhận cả tiến sĩ |

Ý định khớp goldset 13/22 câu dev: phần lớn câu hỏi con số về một học bổng nêu tên (goldset ghi `sql`) đi nhánh `rag`. Theo code, nhánh RAG lại là nhánh tìm được theo tên, nên độ chính xác ý định thấp chưa chắc là câu trả lời sai.

## Độ trễ thật để đối chiếu

`turn_metrics` cùng ngày (cả lượt qua server, hai model cùng trong RAM): nhánh RAG chữ đầu p50 36,7 s, p95 55,9 s (14 lượt); nhánh SQL p50 2,0 s, p95 2,5 s (5 lượt).

## Nhận xét

- Trên 42 câu dev, reranker thêm ~3 s mỗi câu RAG mà chưa cho lợi ích rõ. Chưa đổi cấu hình: cần eval đầy đủ.
- Việc tiếp theo: chạy nốt dev, quyết định có sửa hai lỗi trên không, chốt cấu hình + commit, rồi chạy test một lần.
- Chưa dựng lại `scholarsgoChatbotEvidence.docx`: chờ số cuối.
