# Kết quả eval: devV2AfterFix1

Tiến độ: understand 50/50 · retrieve 50/50 · rerank 0/50 · generate 50/50 · judge 48/50. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 41 | 100.0% | 0.988 | 96.0% |
| none | compare | 3 | 100.0% | 1.000 | 100.0% |
| none | followUp | 10 | 100.0% | 1.000 | 100.0% |
| none | listQuery | 6 | 100.0% | 1.000 | 72.7% |
| none | noAnswer | 6 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 8 | 100.0% | 1.000 | 100.0% |
| none | stillOpen | 8 | 100.0% | 0.938 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 21 | 100.0% | 1.000 | 100.0% |
| none | compare | 3 | 100.0% | 1.000 | 100.0% |
| none | followUp | 6 | 100.0% | 1.000 | 100.0% |
| none | listQuery | 1 | 100.0% | 1.000 | 100.0% |
| none | noAnswer | 6 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 5 | 100.0% | 1.000 | 100.0% |

## Câu trả lời

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 50 | 0 | 0 | 5 | 100.0% (n=34, không đo được 16) | 90.0% (n=50) | 86.7% (n=15) | — |
| compare | 3 | 0 | 0 | 0 | 100.0% (n=3, không đo được 0) | 83.3% (n=3) | 66.7% (n=3) | — |
| followUp | 10 | 0 | 0 | 0 | 100.0% (n=8, không đo được 2) | 95.0% (n=10) | 66.7% (n=3) | — |
| handbook | 5 | 0 | 0 | 3 | 100.0% (n=2, không đo được 3) | 90.0% (n=5) | — (n=0) | — |
| listQuery | 7 | 0 | 0 | 2 | 100.0% (n=4, không đo được 3) | 71.4% (n=7) | — (n=0) | — |
| noAnswer | 9 | 0 | 0 | 0 | 100.0% (n=2, không đo được 7) | 88.9% (n=9) | — (n=0) | — |
| oneFact | 8 | 0 | 0 | 0 | 100.0% (n=8, không đo được 0) | 100.0% (n=8) | 100.0% (n=4) | — |
| stillOpen | 8 | 0 | 0 | 0 | 100.0% (n=7, không đo được 1) | 93.8% (n=8) | 100.0% (n=5) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| listQuery | 1/1 | 0 |
| noAnswer | 7/9 | 0 |
| **Từ chối đúng, tổng** | 8/10 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 8/10 | 0 |
| Từ chối nhầm câu có đáp án | 0/40 | 0 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 50 | 1.6 s | 2.6 s |
| firstToken:canned | 2 | 0.5 s | 0.6 s |
| firstToken:rag | 28 | 1.7 s | 2.3 s |
| firstToken:sql | 20 | 1.6 s | 2.6 s |
| total | 50 | 1.7 s | 2.7 s |
| total:canned | 2 | 0.5 s | 0.6 s |
| total:rag | 28 | 1.8 s | 2.4 s |
| total:sql | 20 | 1.6 s | 2.7 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 50 | 0 | 60059 | 29710 | 0.02091 USD |
| generate | openai/gpt-oss-20b | 48 | 5 | 177912 | 43192 | 0.04579 USD |
| judge | qwen/qwen3.8-27b | 48 | 0 | 83202 | 6512 | 0.09261 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00133 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.15931 USD. Giá Groq ngày 2026-12-22.
