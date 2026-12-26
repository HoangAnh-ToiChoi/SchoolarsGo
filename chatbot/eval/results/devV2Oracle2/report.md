# Kết quả eval: devV2Oracle2

Tiến độ: understand 10/10 · retrieve 10/10 · rerank 0/10 · generate 0/10 · judge 0/10. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 10 | 100.0% | 1.000 | 100.0% |
| none | followUp | 10 | 100.0% | 1.000 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 7 | 100.0% | 1.000 | 100.0% |
| none | followUp | 7 | 100.0% | 1.000 | 100.0% |

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 10 | 0 | 11925 | 6717 | 0.00445 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình —. Cả lượt, kể cả lần chạy lại và giám khảo: 0.00445 USD. Giá Groq ngày 2026-12-22.
