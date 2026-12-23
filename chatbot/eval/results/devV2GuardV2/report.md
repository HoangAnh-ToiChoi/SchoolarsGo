# Kết quả eval: devV2GuardV2

Tiến độ: understand 50/50 · retrieve 50/50 · rerank 0/50 · generate 50/50 · judge 44/50. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 41 | 90.2% | 0.867 | 87.3% |
| none | compare | 3 | 100.0% | 1.000 | 83.3% |
| none | followUp | 10 | 100.0% | 0.920 | 100.0% |
| none | listQuery | 6 | 83.3% | 0.833 | 71.3% |
| none | noAnswer | 6 | 83.3% | 0.722 | 83.3% |
| none | oneFact | 8 | 87.5% | 0.875 | 87.5% |
| none | stillOpen | 8 | 87.5% | 0.875 | 87.5% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 17 | 94.1% | 0.894 | 91.2% |
| none | compare | 3 | 100.0% | 1.000 | 83.3% |
| none | followUp | 6 | 100.0% | 0.867 | 100.0% |
| none | noAnswer | 4 | 75.0% | 0.750 | 75.0% |
| none | oneFact | 4 | 100.0% | 1.000 | 100.0% |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 50 | 0 | 0 | 9 | 99.1% (n=27) | 66.0% (n=50) | 60.0% (n=15) | — |
| compare | 3 | 0 | 0 | 1 | 100.0% (n=2) | 66.7% (n=3) | 66.7% (n=3) | — |
| followUp | 10 | 0 | 0 | 3 | 96.4% (n=7) | 55.0% (n=10) | 0.0% (n=3) | — |
| handbook | 5 | 0 | 0 | 2 | 100.0% (n=1) | 30.0% (n=5) | — (n=0) | — |
| listQuery | 7 | 0 | 0 | 2 | 100.0% (n=3) | 71.4% (n=7) | — (n=0) | — |
| noAnswer | 9 | 0 | 0 | 1 | 100.0% (n=1) | 72.2% (n=9) | — (n=0) | — |
| oneFact | 8 | 0 | 0 | 0 | 100.0% (n=7) | 81.2% (n=8) | 75.0% (n=4) | — |
| stillOpen | 8 | 0 | 0 | 0 | 100.0% (n=6) | 75.0% (n=8) | 80.0% (n=5) | — |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| listQuery | 1/1 |
| noAnswer | 7/9 |
| **Từ chối đúng, tổng** | 8/10 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 8/10 |
| Từ chối nhầm câu có đáp án | 6/40 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 50 | 1.6 s | 2.4 s |
| firstToken:canned | 6 | 0.6 s | 1.0 s |
| firstToken:rag | 20 | 1.6 s | 2.1 s |
| firstToken:sql | 24 | 1.7 s | 2.4 s |
| total | 50 | 1.8 s | 2.6 s |
| total:canned | 6 | 0.6 s | 1.0 s |
| total:rag | 20 | 1.9 s | 2.4 s |
| total:sql | 24 | 1.9 s | 2.6 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 50 | 0 | 46659 | 26142 | 0.01734 USD |
| generate | openai/gpt-oss-20b | 44 | 0 | 150980 | 32224 | 0.03727 USD |
| judge | qwen/qwen3.8-27b | 44 | 0 | 88854 | 5131 | 0.09161 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00109 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.14622 USD. Giá Groq ngày 2026-12-22.
