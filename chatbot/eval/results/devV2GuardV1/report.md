# Kết quả eval: devV2GuardV1

Tiến độ: understand 50/50 · retrieve 50/50 · rerank 0/50 · generate 50/50 · judge 43/50. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 41 | 19.5% | 0.195 | 13.0% |
| none | compare | 3 | 66.7% | 0.667 | 33.3% |
| none | followUp | 10 | 0.0% | 0.000 | 0.0% |
| none | listQuery | 6 | 66.7% | 0.667 | 38.9% |
| none | noAnswer | 6 | 0.0% | 0.000 | 0.0% |
| none | oneFact | 8 | 25.0% | 0.250 | 25.0% |
| none | stillOpen | 8 | 0.0% | 0.000 | 0.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 18 | 22.2% | 0.222 | 16.7% |
| none | compare | 3 | 66.7% | 0.667 | 33.3% |
| none | followUp | 6 | 0.0% | 0.000 | 0.0% |
| none | noAnswer | 5 | 0.0% | 0.000 | 0.0% |
| none | oneFact | 4 | 50.0% | 0.500 | 50.0% |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 50 | 1 | 0 | 10 | 85.2% (n=9) | 22.0% (n=50) | 13.3% (n=15) | — |
| compare | 3 | 1 | 0 | 0 | 50.0% (n=2) | 16.7% (n=3) | 0.0% (n=3) | — |
| followUp | 10 | 0 | 0 | 7 | — (n=0) | 0.0% (n=10) | 0.0% (n=3) | — |
| handbook | 5 | 0 | 0 | 1 | — (n=0) | 0.0% (n=5) | — (n=0) | — |
| listQuery | 7 | 0 | 0 | 1 | 100.0% (n=4) | 42.9% (n=7) | — (n=0) | — |
| noAnswer | 9 | 0 | 0 | 1 | 66.7% (n=1) | 50.0% (n=9) | — (n=0) | — |
| oneFact | 8 | 0 | 0 | 0 | 100.0% (n=2) | 25.0% (n=8) | 50.0% (n=4) | — |
| stillOpen | 8 | 0 | 0 | 0 | — (n=0) | 12.5% (n=8) | 0.0% (n=5) | — |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| listQuery | 1/1 |
| noAnswer | 7/9 |
| **Từ chối đúng, tổng** | 8/10 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 8/10 |
| Từ chối nhầm câu có đáp án | 24/40 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 49 | 1.5 s | 2.6 s |
| firstToken:canned | 6 | 0.5 s | 0.9 s |
| firstToken:rag | 19 | 1.8 s | 2.7 s |
| firstToken:sql | 24 | 1.5 s | 2.6 s |
| total | 49 | 1.6 s | 2.7 s |
| total:canned | 6 | 0.5 s | 0.9 s |
| total:rag | 19 | 1.9 s | 2.7 s |
| total:sql | 24 | 1.6 s | 2.7 s |

Không tính 0 lượt dính 429 và 1 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 50 | 0 | 46659 | 26822 | 0.01759 USD |
| generate | openai/gpt-oss-20b | 44 | 0 | 166560 | 35626 | 0.04114 USD |
| judge | qwen/qwen3.8-27b | 43 | 0 | 94644 | 3441 | 0.08948 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00117 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.14821 USD. Giá Groq ngày 2026-12-22.
