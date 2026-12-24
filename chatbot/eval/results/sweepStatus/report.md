# Kết quả eval: sweepStatus

Tiến độ: understand 382/382 · retrieve 382/382 · rerank 0/382 · generate 382/382 · judge 0/382. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 382 | 100.0% | 0.999 | 100.0% |
| none | closed | 73 | 100.0% | 1.000 | 100.0% |
| none | noDeadline | 115 | 100.0% | 0.996 | 100.0% |
| none | open | 194 | 100.0% | 1.000 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 73 | 100.0% | 1.000 | 100.0% |
| none | closed | 13 | 100.0% | 1.000 | 100.0% |
| none | noDeadline | 12 | 100.0% | 1.000 | 100.0% |
| none | open | 48 | 100.0% | 1.000 | 100.0% |

## Câu trả lời

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 382 | 0 | 382 | 0 | — (n=0, không đo được 382) | — (n=0) | — (n=0) | — |
| closed | 73 | 0 | 73 | 0 | — (n=0, không đo được 73) | — (n=0) | — (n=0) | — |
| noDeadline | 115 | 0 | 115 | 0 | — (n=0, không đo được 115) | — (n=0) | — (n=0) | — |
| open | 194 | 0 | 194 | 0 | — (n=0, không đo được 194) | — (n=0) | — (n=0) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| **Từ chối đúng, tổng** | 0/0 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 0/0 | 0 |
| Từ chối nhầm câu có đáp án | 0/0 | 382 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 382 | 1.7 s | 3.2 s |
| firstToken:rag | 73 | 2.6 s | 4.4 s |
| firstToken:sql | 309 | 1.6 s | 2.8 s |
| total | 382 | 1.7 s | 3.2 s |
| total:rag | 73 | 2.6 s | 4.4 s |
| total:sql | 309 | 1.6 s | 2.9 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 382 | 0 | 580052 | 320880 | 0.21413 USD |
| generate | openai/gpt-oss-20b | 382 | 0 | 1149436 | 302124 | 0.30417 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00136 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.51829 USD. Giá Groq ngày 2026-12-22.
