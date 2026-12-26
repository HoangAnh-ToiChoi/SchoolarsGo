# Kết quả eval: probeV2A

Tiến độ: understand 40/40 · retrieve 40/40 · rerank 0/40 · generate 40/40 · judge 0/40. Cấu hình ở `config.json`.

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

## Câu trả lời

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 40 | 0 | 39 | 0 | — (n=0, không đo được 40) | 0.0% (n=1) | — (n=0) | — |
| compare | 3 | 0 | 3 | 0 | — (n=0, không đo được 3) | — (n=0) | — (n=0) | — |
| followUp | 4 | 0 | 4 | 0 | — (n=0, không đo được 4) | — (n=0) | — (n=0) | — |
| handbook | 4 | 0 | 4 | 0 | — (n=0, không đo được 4) | — (n=0) | — (n=0) | — |
| listQuery | 9 | 0 | 9 | 0 | — (n=0, không đo được 9) | — (n=0) | — (n=0) | — |
| noAnswer | 7 | 0 | 6 | 0 | — (n=0, không đo được 7) | 0.0% (n=1) | — (n=0) | — |
| oneFact | 7 | 0 | 7 | 0 | — (n=0, không đo được 7) | — (n=0) | — (n=0) | — |
| stillOpen | 6 | 0 | 6 | 0 | — (n=0, không đo được 6) | — (n=0) | — (n=0) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| **Từ chối đúng, tổng** | 0/0 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 0/0 | 0 |
| Từ chối nhầm câu có đáp án | 1/1 | 39 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 40 | 1.6 s | 3.1 s |
| firstToken:canned | 1 | 0.6 s | 0.6 s |
| firstToken:rag | 27 | 1.6 s | 2.6 s |
| firstToken:sql | 12 | 1.7 s | 4.4 s |
| total | 40 | 1.6 s | 3.1 s |
| total:canned | 1 | 0.6 s | 0.6 s |
| total:rag | 27 | 1.6 s | 2.8 s |
| total:sql | 12 | 1.7 s | 4.6 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 40 | 0 | 47757 | 21164 | 0.01574 USD |
| generate | openai/gpt-oss-20b | 39 | 0 | 170134 | 42682 | 0.04429 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00150 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.06003 USD. Giá Groq ngày 2026-12-22.
