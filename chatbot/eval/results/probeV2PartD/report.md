# Kết quả eval: probeV2PartD

Tiến độ: understand 21/21 · retrieve 21/21 · rerank 0/21 · generate 21/21 · judge 0/21. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 6 | 100.0% | 1.000 | 100.0% |
| none | compare | 1 | 100.0% | 1.000 | 100.0% |
| none | followUp | 4 | 100.0% | 1.000 | 100.0% |
| none | noAnswer | 1 | 100.0% | 1.000 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 6 | 100.0% | 1.000 | 100.0% |
| none | compare | 1 | 100.0% | 1.000 | 100.0% |
| none | followUp | 4 | 100.0% | 1.000 | 100.0% |
| none | noAnswer | 1 | 100.0% | 1.000 | 100.0% |

## Câu trả lời

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 21 | 0 | 21 | 0 | — (n=0, không đo được 21) | — (n=0) | — (n=0) | — |
| compare | 1 | 0 | 1 | 0 | — (n=0, không đo được 1) | — (n=0) | — (n=0) | — |
| followUp | 4 | 0 | 4 | 0 | — (n=0, không đo được 4) | — (n=0) | — (n=0) | — |
| handbook | 4 | 0 | 4 | 0 | — (n=0, không đo được 4) | — (n=0) | — (n=0) | — |
| listQuery | 9 | 0 | 9 | 0 | — (n=0, không đo được 9) | — (n=0) | — (n=0) | — |
| noAnswer | 3 | 0 | 3 | 0 | — (n=0, không đo được 3) | — (n=0) | — (n=0) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| **Từ chối đúng, tổng** | 0/0 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 0/0 | 0 |
| Từ chối nhầm câu có đáp án | 0/0 | 21 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 21 | 1.7 s | 2.7 s |
| firstToken:rag | 17 | 1.7 s | 3.8 s |
| firstToken:sql | 4 | 1.0 s | 1.8 s |
| total | 21 | 1.7 s | 2.7 s |
| total:rag | 17 | 1.8 s | 4.0 s |
| total:sql | 4 | 1.0 s | 1.8 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 21 | 0 | 25162 | 10298 | 0.00798 USD |
| generate | openai/gpt-oss-20b | 21 | 6 | 70072 | 19432 | 0.01891 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00128 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.02689 USD. Giá Groq ngày 2026-12-22.
