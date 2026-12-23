# Kết quả eval: sweepDeadlineFix

Tiến độ: understand 2/2 · retrieve 2/2 · rerank 0/2 · generate 2/2 · judge 0/2. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 2 | 100.0% | 1.000 | 100.0% |
| none | noDeadline | 2 | 100.0% | 1.000 | 100.0% |
| bge | tất cả | 2 | 100.0% | 1.000 | 100.0% |
| bge | noDeadline | 2 | 100.0% | 1.000 | 100.0% |
| bge8 | tất cả | 2 | 100.0% | 1.000 | 100.0% |
| bge8 | noDeadline | 2 | 100.0% | 1.000 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 0 | — | — | — |
| bge | tất cả | 0 | — | — | — |
| bge8 | tất cả | 0 | — | — | — |

## Câu trả lời

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 2 | 0 | 2 | 0 | — (n=0, không đo được 2) | — (n=0) | — (n=0) | — |
| noDeadline | 2 | 0 | 2 | 0 | — (n=0, không đo được 2) | — (n=0) | — (n=0) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| **Từ chối đúng, tổng** | 0/0 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 0/0 | 0 |
| Từ chối nhầm câu có đáp án | 0/0 | 2 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 2 | 1.4 s | 3.7 s |
| firstToken:sql | 2 | 1.4 s | 3.7 s |
| total | 2 | 1.4 s | 3.7 s |
| total:sql | 2 | 1.4 s | 3.7 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 2 | 0 | 2412 | 1224 | 0.00085 USD |
| generate | openai/gpt-oss-20b | 2 | 0 | 6298 | 1062 | 0.00145 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00115 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.00230 USD. Giá Groq ngày 2026-12-22.
