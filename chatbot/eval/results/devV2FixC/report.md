# Kết quả eval: devV2FixC

Tiến độ: understand 50/50 · retrieve 50/50 · rerank 0/50 · generate 50/50 · judge 48/50. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 41 | 97.6% | 0.951 | 94.0% |
| none | compare | 3 | 100.0% | 1.000 | 100.0% |
| none | followUp | 10 | 90.0% | 0.850 | 90.0% |
| none | listQuery | 6 | 100.0% | 1.000 | 75.7% |
| none | noAnswer | 6 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 8 | 100.0% | 1.000 | 100.0% |
| none | stillOpen | 8 | 100.0% | 0.938 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 22 | 95.5% | 0.932 | 92.1% |
| none | compare | 3 | 100.0% | 1.000 | 100.0% |
| none | followUp | 7 | 85.7% | 0.786 | 85.7% |
| none | listQuery | 1 | 100.0% | 1.000 | 26.3% |
| none | noAnswer | 6 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 5 | 100.0% | 1.000 | 100.0% |

## Câu trả lời

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 50 | 0 | 0 | 7 | 100.0% (n=34, không đo được 16) | 89.0% (n=50) | 66.7% (n=15) | — |
| compare | 3 | 0 | 0 | 0 | 100.0% (n=3, không đo được 0) | 100.0% (n=3) | 33.3% (n=3) | — |
| followUp | 10 | 0 | 0 | 1 | 100.0% (n=9, không đo được 1) | 85.0% (n=10) | 33.3% (n=3) | — |
| handbook | 5 | 0 | 0 | 3 | 100.0% (n=2, không đo được 3) | 80.0% (n=5) | — (n=0) | — |
| listQuery | 7 | 0 | 0 | 3 | 100.0% (n=4, không đo được 3) | 71.4% (n=7) | — (n=0) | — |
| noAnswer | 9 | 0 | 0 | 0 | 100.0% (n=2, không đo được 7) | 100.0% (n=9) | — (n=0) | — |
| oneFact | 8 | 0 | 0 | 0 | 100.0% (n=8, không đo được 0) | 93.8% (n=8) | 75.0% (n=4) | — |
| stillOpen | 8 | 0 | 0 | 0 | 100.0% (n=6, không đo được 2) | 93.8% (n=8) | 100.0% (n=5) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| listQuery | 0/1 | 0 |
| noAnswer | 7/9 | 0 |
| **Từ chối đúng, tổng** | 7/10 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 9/10 | 0 |
| Từ chối nhầm câu có đáp án | 0/40 | 0 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 50 | 1.6 s | 3.0 s |
| firstToken:canned | 2 | 0.6 s | 0.8 s |
| firstToken:rag | 29 | 1.8 s | 3.0 s |
| firstToken:sql | 19 | 1.4 s | 3.3 s |
| total | 50 | 1.8 s | 3.3 s |
| total:canned | 2 | 0.6 s | 0.8 s |
| total:rag | 29 | 2.0 s | 3.3 s |
| total:sql | 19 | 1.6 s | 3.3 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 50 | 0 | 60059 | 30072 | 0.02104 USD |
| generate | openai/gpt-oss-20b | 48 | 0 | 202582 | 50428 | 0.05259 USD |
| judge | qwen/qwen3.8-27b | 48 | 0 | 81928 | 5939 | 0.08930 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00147 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.16293 USD. Giá Groq ngày 2026-12-22.
