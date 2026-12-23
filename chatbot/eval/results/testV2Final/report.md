# Kết quả eval: testV2Final

Tiến độ: understand 150/150 · retrieve 150/150 · rerank 0/150 · generate 150/150 · judge 149/150. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 123 | 91.9% | 0.900 | 82.6% |
| none | compare | 10 | 100.0% | 1.000 | 85.0% |
| none | followUp | 30 | 86.7% | 0.833 | 86.7% |
| none | listQuery | 18 | 77.8% | 0.708 | 23.0% |
| none | noAnswer | 15 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 25 | 100.0% | 1.000 | 100.0% |
| none | stillOpen | 25 | 92.0% | 0.920 | 92.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 66 | 90.9% | 0.883 | 84.2% |
| none | compare | 9 | 100.0% | 1.000 | 88.9% |
| none | followUp | 23 | 87.0% | 0.848 | 87.0% |
| none | listQuery | 6 | 66.7% | 0.458 | 9.2% |
| none | noAnswer | 11 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 16 | 100.0% | 1.000 | 100.0% |
| none | stillOpen | 1 | 0.0% | 0.000 | 0.0% |

## Câu trả lời

Không đo được: 0 câu chưa chạy, 0 câu hỏng vì hết hạn mức LLM.

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 150 | 0 | 0 | 28 | 98.8% (n=98, không đo được 52) | 74.3% (n=150) | 74.5% (n=55) | — |
| compare | 10 | 0 | 0 | 0 | 100.0% (n=10, không đo được 0) | 80.0% (n=10) | 50.0% (n=10) | — |
| followUp | 30 | 0 | 0 | 5 | 100.0% (n=21, không đo được 9) | 66.7% (n=30) | 53.3% (n=15) | — |
| handbook | 15 | 0 | 0 | 10 | 100.0% (n=2, không đo được 13) | 46.7% (n=15) | — (n=0) | — |
| listQuery | 20 | 0 | 0 | 6 | 100.0% (n=11, không đo được 9) | 52.5% (n=20) | — (n=0) | — |
| noAnswer | 25 | 0 | 0 | 4 | 85.7% (n=7, không đo được 18) | 80.0% (n=25) | — (n=0) | — |
| oneFact | 25 | 0 | 0 | 0 | 100.0% (n=25, không đo được 0) | 96.0% (n=25) | 90.9% (n=11) | — |
| stillOpen | 25 | 0 | 0 | 3 | 99.4% (n=22, không đo được 3) | 88.0% (n=25) | 94.7% (n=19) | — |

Không đo được faithfulness khi không có khẳng định nào để đối chiếu với nguồn: câu mẫu, câu từ chối, câu giám khảo quên tách khẳng định hoặc chưa chấm.

| Từ chối | Số câu / đã chấm | Không đo được |
| --- | --- | --- |
| listQuery | 1/2 | 0 |
| noAnswer | 14/24 | 0 |
| stillOpen | 0/2 | 0 |
| **Từ chối đúng, tổng** | 15/28 | 0 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 21/28 | 0 |
| Từ chối nhầm câu có đáp án | 9/122 | 0 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 150 | 1.5 s | 2.4 s |
| firstToken:canned | 1 | 0.7 s | 0.7 s |
| firstToken:rag | 91 | 1.6 s | 2.4 s |
| firstToken:sql | 58 | 1.4 s | 2.0 s |
| total | 150 | 1.6 s | 2.5 s |
| total:canned | 1 | 0.7 s | 0.7 s |
| total:rag | 91 | 1.6 s | 2.9 s |
| total:sql | 58 | 1.4 s | 2.0 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 150 | 0 | 181649 | 91190 | 0.06371 USD |
| generate | openai/gpt-oss-20b | 149 | 11 | 547838 | 124276 | 0.13787 USD |
| judge | qwen/qwen3.8-27b | 149 | 0 | 250516 | 17774 | 0.27151 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00134 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.47309 USD. Giá Groq ngày 2026-12-22.
