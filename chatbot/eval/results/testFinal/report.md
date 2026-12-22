# Kết quả eval: testFinal

Tiến độ: understand 96/96 · retrieve 96/96 · rerank 0/96 · generate 96/96 · judge 88/96. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 83 | 97.6% | 0.958 | 97.6% |
| none | compare | 10 | 100.0% | 1.000 | 100.0% |
| none | followUp | 13 | 92.3% | 0.885 | 92.3% |
| none | hybrid | 10 | 100.0% | 1.000 | 100.0% |
| none | list | 13 | 100.0% | 0.923 | 100.0% |
| none | missingField | 2 | 100.0% | 1.000 | 100.0% |
| none | single | 35 | 97.1% | 0.971 | 97.1% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 55 | 98.2% | 0.973 | 98.2% |
| none | compare | 10 | 100.0% | 1.000 | 100.0% |
| none | followUp | 7 | 100.0% | 0.929 | 100.0% |
| none | hybrid | 8 | 100.0% | 1.000 | 100.0% |
| none | list | 3 | 100.0% | 1.000 | 100.0% |
| none | missingField | 1 | 100.0% | 1.000 | 100.0% |
| none | single | 26 | 96.2% | 0.962 | 96.2% |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 96 | 0 | 0 | 0 | 98.3% (n=82) | 89.1% (n=96) | 83.8% (n=37) | 84.4% |
| compare | 10 | 0 | 0 | 0 | 100.0% (n=10) | 90.0% (n=10) | 57.1% (n=7) | 100.0% |
| followUp | 13 | 0 | 0 | 0 | 95.8% (n=12) | 76.9% (n=13) | 100.0% (n=5) | 84.6% |
| greeting | 1 | 0 | 0 | 0 | — (n=0) | 100.0% (n=1) | — (n=0) | 100.0% |
| hybrid | 10 | 0 | 0 | 0 | 96.7% (n=10) | 95.0% (n=10) | 100.0% (n=10) | 80.0% |
| list | 13 | 0 | 0 | 0 | 96.5% (n=13) | 92.3% (n=13) | — (n=0) | 76.9% |
| missingField | 2 | 0 | 0 | 0 | 100.0% (n=1) | 100.0% (n=2) | — (n=0) | 100.0% |
| noData | 3 | 0 | 0 | 0 | — (n=0) | 100.0% (n=3) | — (n=0) | 100.0% |
| outOfScope | 6 | 0 | 0 | 0 | — (n=0) | 100.0% (n=6) | — (n=0) | 100.0% |
| single | 35 | 0 | 0 | 0 | 99.7% (n=34) | 87.1% (n=35) | 80.0% (n=15) | 80.0% |
| stale | 3 | 0 | 0 | 0 | 100.0% (n=2) | 83.3% (n=3) | — (n=0) | 66.7% |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| missingField | 1/2 |
| noData | 3/3 |
| outOfScope | 6/6 |
| stale | 1/3 |
| **Từ chối đúng, tổng** | 11/14 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 13/14 |
| Từ chối nhầm câu có đáp án | 2/82 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 96 | 1.5 s | 2.9 s |
| firstToken:canned | 8 | 0.6 s | 0.8 s |
| firstToken:rag | 57 | 1.6 s | 2.6 s |
| firstToken:sql | 31 | 1.4 s | 4.1 s |
| total | 96 | 1.6 s | 2.9 s |
| total:canned | 8 | 0.6 s | 0.8 s |
| total:rag | 57 | 1.7 s | 2.6 s |
| total:sql | 31 | 1.5 s | 4.2 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 96 | 1 | 84417 | 45839 | 0.03085 USD |
| generate | openai/gpt-oss-20b | 88 | 0 | 186794 | 43092 | 0.04727 USD |
| judge | qwen/qwen3.8-27b | 88 | 0 | 127331 | 12407 | 0.15149 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00081 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.22961 USD. Giá Groq ngày 2026-12-22.
