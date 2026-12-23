# Kết quả eval: probeV2A

Tiến độ: understand 40/40 · retrieve 40/40 · rerank 0/40 · generate 0/40 · judge 0/40. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 23 | 100.0% | 0.971 | 100.0% |
| none | compare | 3 | 100.0% | 1.000 | 100.0% |
| none | followUp | 4 | 100.0% | 1.000 | 100.0% |
| none | noAnswer | 3 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 7 | 100.0% | 0.905 | 100.0% |
| none | stillOpen | 6 | 100.0% | 1.000 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 16 | 100.0% | 0.958 | 100.0% |
| none | compare | 3 | 100.0% | 1.000 | 100.0% |
| none | followUp | 4 | 100.0% | 1.000 | 100.0% |
| none | noAnswer | 3 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 5 | 100.0% | 0.867 | 100.0% |
| none | stillOpen | 1 | 100.0% | 1.000 | 100.0% |

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 40 | 0 | 47757 | 21164 | 0.01574 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình —. Cả lượt, kể cả lần chạy lại và giám khảo: 0.01574 USD. Giá Groq ngày 2026-12-22.
