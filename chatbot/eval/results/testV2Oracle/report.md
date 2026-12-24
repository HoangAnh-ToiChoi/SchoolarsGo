# Kết quả eval: testV2Oracle

Tiến độ: understand 30/30 · retrieve 30/30 · rerank 0/30 · generate 0/30 · judge 0/30. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 30 | 100.0% | 0.983 | 100.0% |
| none | followUp | 30 | 100.0% | 0.983 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 22 | 100.0% | 0.977 | 100.0% |
| none | followUp | 22 | 100.0% | 0.977 | 100.0% |

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 30 | 0 | 37140 | 19211 | 0.01323 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình —. Cả lượt, kể cả lần chạy lại và giám khảo: 0.01323 USD. Giá Groq ngày 2026-12-22.
