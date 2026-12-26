# Kết quả eval: devV2PartD

Tiến độ: understand 15/15 · retrieve 15/15 · rerank 0/15 · generate 15/15 · judge 15/15. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 12 | 100.0% | 1.000 | 87.8% |
| none | compare | 2 | 100.0% | 1.000 | 100.0% |
| none | followUp | 4 | 100.0% | 1.000 | 100.0% |
| none | listQuery | 4 | 100.0% | 1.000 | 63.5% |
| none | oneFact | 1 | 100.0% | 1.000 | 100.0% |
| none | stillOpen | 1 | 100.0% | 1.000 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 8 | 100.0% | 1.000 | 81.8% |
| none | compare | 2 | 100.0% | 1.000 | 100.0% |
| none | followUp | 3 | 100.0% | 1.000 | 100.0% |
| none | listQuery | 3 | 100.0% | 1.000 | 51.4% |

## Câu trả lời

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 15 | 0 | 0 | 4 | 100.0% (n=9, không đo được 6) | 80.0% (n=15) | 83.3% (n=6) | — |
| compare | 2 | 0 | 0 | 0 | 100.0% (n=2, không đo được 0) | 100.0% (n=2) | 100.0% (n=2) | — |
| followUp | 4 | 0 | 0 | 0 | 100.0% (n=3, không đo được 1) | 100.0% (n=4) | 50.0% (n=2) | — |
| handbook | 2 | 0 | 0 | 2 | — (n=0, không đo được 2) | 50.0% (n=2) | — (n=0) | — |
| listQuery | 5 | 0 | 0 | 2 | 100.0% (n=2, không đo được 3) | 60.0% (n=5) | — (n=0) | — |
| oneFact | 1 | 0 | 0 | 0 | 100.0% (n=1, không đo được 0) | 100.0% (n=1) | 100.0% (n=1) | — |
| stillOpen | 1 | 0 | 0 | 0 | 100.0% (n=1, không đo được 0) | 100.0% (n=1) | 100.0% (n=1) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| listQuery | 1/1 | 0 |
| **Từ chối đúng, tổng** | 1/1 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 1/1 | 0 |
| Từ chối nhầm câu có đáp án | 0/14 | 0 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 15 | 1.6 s | 2.8 s |
| firstToken:rag | 11 | 1.6 s | 2.8 s |
| firstToken:sql | 4 | 1.6 s | 2.5 s |
| total | 15 | 1.6 s | 3.3 s |
| total:rag | 11 | 1.6 s | 3.3 s |
| total:sql | 4 | 1.6 s | 2.5 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 15 | 0 | 18117 | 8718 | 0.00622 USD |
| generate | openai/gpt-oss-20b | 15 | 5 | 37720 | 12358 | 0.01086 USD |
| judge | qwen/qwen3.8-27b | 15 | 0 | 28673 | 2073 | 0.03123 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00114 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.04831 USD. Giá Groq ngày 2026-12-22.
