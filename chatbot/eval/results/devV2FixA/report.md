# Kết quả eval: devV2FixA

Tiến độ: understand 50/50 · retrieve 50/50 · rerank 0/50 · generate 50/50 · judge 47/50. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 41 | 95.1% | 0.927 | 93.4% |
| none | compare | 3 | 100.0% | 1.000 | 100.0% |
| none | followUp | 10 | 100.0% | 0.950 | 100.0% |
| none | listQuery | 6 | 83.3% | 0.833 | 71.3% |
| none | noAnswer | 6 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 8 | 87.5% | 0.875 | 87.5% |
| none | stillOpen | 8 | 100.0% | 0.938 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 22 | 95.5% | 0.955 | 95.5% |
| none | compare | 3 | 100.0% | 1.000 | 100.0% |
| none | followUp | 7 | 100.0% | 1.000 | 100.0% |
| none | noAnswer | 6 | 100.0% | 1.000 | 100.0% |
| none | oneFact | 5 | 80.0% | 0.800 | 80.0% |
| none | stillOpen | 1 | 100.0% | 1.000 | 100.0% |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 50 | 1 | 0 | 5 | 96.4% (n=33) | 87.0% (n=50) | 66.7% (n=15) | — |
| compare | 3 | 0 | 0 | 0 | 100.0% (n=3) | 100.0% (n=3) | 33.3% (n=3) | — |
| followUp | 10 | 0 | 0 | 0 | 97.8% (n=9) | 85.0% (n=10) | 33.3% (n=3) | — |
| handbook | 5 | 0 | 0 | 3 | 100.0% (n=2) | 80.0% (n=5) | — (n=0) | — |
| listQuery | 7 | 0 | 0 | 2 | 100.0% (n=3) | 71.4% (n=7) | — (n=0) | — |
| noAnswer | 9 | 0 | 0 | 0 | 100.0% (n=2) | 94.4% (n=9) | — (n=0) | — |
| oneFact | 8 | 1 | 0 | 0 | 87.5% (n=8) | 81.2% (n=8) | 75.0% (n=4) | — |
| stillOpen | 8 | 0 | 0 | 0 | 100.0% (n=6) | 100.0% (n=8) | 100.0% (n=5) | — |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| listQuery | 1/1 |
| noAnswer | 7/9 |
| **Từ chối đúng, tổng** | 8/10 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 9/10 |
| Từ chối nhầm câu có đáp án | 2/40 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 49 | 1.7 s | 3.0 s |
| firstToken:canned | 2 | 0.7 s | 0.8 s |
| firstToken:rag | 27 | 1.7 s | 2.7 s |
| firstToken:sql | 20 | 1.8 s | 3.0 s |
| total | 49 | 1.8 s | 3.2 s |
| total:canned | 2 | 0.7 s | 0.8 s |
| total:rag | 27 | 1.8 s | 2.9 s |
| total:sql | 20 | 1.8 s | 3.2 s |

Không tính 0 lượt dính 429 và 1 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 50 | 0 | 57109 | 28382 | 0.01993 USD |
| generate | openai/gpt-oss-20b | 48 | 0 | 169338 | 42580 | 0.04412 USD |
| judge | qwen/qwen3.8-27b | 47 | 0 | 78108 | 5408 | 0.08412 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00128 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.14816 USD. Giá Groq ngày 2026-12-22.
