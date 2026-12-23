# Kết quả eval: testV2Rule

Tiến độ: understand 150/150 · retrieve 150/150 · rerank 0/150 · generate 150/150 · judge 62/150. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 123 | 7.3% | 0.057 | 4.8% |
| none | compare | 10 | 0.0% | 0.031 | 0.0% |
| none | followUp | 30 | 10.0% | 0.061 | 10.0% |
| none | listQuery | 18 | 22.2% | 0.193 | 4.9% |
| none | noAnswer | 15 | 0.0% | 0.000 | 0.0% |
| none | oneFact | 25 | 0.0% | 0.000 | 0.0% |
| none | stillOpen | 25 | 8.0% | 0.053 | 8.0% |
| bge | tất cả | 123 | 7.3% | 0.057 | 4.8% |
| bge | compare | 10 | 0.0% | 0.031 | 0.0% |
| bge | followUp | 30 | 10.0% | 0.061 | 10.0% |
| bge | listQuery | 18 | 22.2% | 0.193 | 4.9% |
| bge | noAnswer | 15 | 0.0% | 0.000 | 0.0% |
| bge | oneFact | 25 | 0.0% | 0.000 | 0.0% |
| bge | stillOpen | 25 | 8.0% | 0.053 | 8.0% |
| bge8 | tất cả | 123 | 7.3% | 0.057 | 4.8% |
| bge8 | compare | 10 | 0.0% | 0.031 | 0.0% |
| bge8 | followUp | 30 | 10.0% | 0.061 | 10.0% |
| bge8 | listQuery | 18 | 22.2% | 0.193 | 4.9% |
| bge8 | noAnswer | 15 | 0.0% | 0.000 | 0.0% |
| bge8 | oneFact | 25 | 0.0% | 0.000 | 0.0% |
| bge8 | stillOpen | 25 | 8.0% | 0.053 | 8.0% |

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
| tất cả | 150 | 0 | 0 | 57 | 97.2% (n=4, không đo được 146) | 6.7% (n=150) | 9.1% (n=55) | — |
| compare | 10 | 0 | 0 | 4 | — (n=0, không đo được 10) | 0.0% (n=10) | 0.0% (n=10) | — |
| followUp | 30 | 0 | 0 | 11 | — (n=0, không đo được 30) | 0.0% (n=30) | 20.0% (n=15) | — |
| handbook | 15 | 0 | 0 | 6 | — (n=0, không đo được 15) | 0.0% (n=15) | — (n=0) | — |
| listQuery | 20 | 0 | 0 | 5 | 97.2% (n=4, không đo được 16) | 20.0% (n=20) | — (n=0) | — |
| noAnswer | 25 | 0 | 0 | 9 | — (n=0, không đo được 25) | 24.0% (n=25) | — (n=0) | — |
| oneFact | 25 | 0 | 0 | 12 | — (n=0, không đo được 25) | 0.0% (n=25) | 0.0% (n=11) | — |
| stillOpen | 25 | 0 | 0 | 10 | — (n=0, không đo được 25) | 0.0% (n=25) | 10.5% (n=19) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| listQuery | 2/2 | 0 |
| noAnswer | 15/24 | 0 |
| stillOpen | 0/2 | 0 |
| **Từ chối đúng, tổng** | 17/28 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 17/28 | 0 |
| Từ chối nhầm câu có đáp án | 72/122 | 0 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 150 | 0.0 s | 0.0 s |
| firstToken:canned | 88 | 0.0 s | 0.0 s |
| firstToken:sql | 62 | 0.0 s | 0.0 s |
| total | 150 | 0.0 s | 0.0 s |
| total:canned | 88 | 0.0 s | 0.0 s |
| total:sql | 62 | 0.0 s | 0.0 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 150 | 150 | 0 | 0 | — |
| generate | openai/gpt-oss-20b | 62 | 62 | 0 | 0 | — |
| judge | qwen/qwen3.8-27b | 62 | 0 | 210500 | 5201 | 0.18920 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình —. Cả lượt, kể cả lần chạy lại và giám khảo: —. Giá Groq ngày 2026-12-22.
