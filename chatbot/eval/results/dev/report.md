# Kết quả eval: dev

Tiến độ: understand 47/47 · retrieve 47/47 · rerank 47/47 · generate 47/47 · judge 44/47. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 42 | 81.0% | 0.756 | 81.0% |
| none | compare | 5 | 60.0% | 0.633 | 60.0% |
| none | followUp | 7 | 100.0% | 0.893 | 100.0% |
| none | hybrid | 5 | 60.0% | 0.483 | 60.0% |
| none | list | 7 | 57.1% | 0.500 | 57.1% |
| none | single | 18 | 94.4% | 0.912 | 94.4% |
| bge | tất cả | 42 | 81.0% | 0.756 | 81.0% |
| bge | compare | 5 | 60.0% | 0.633 | 60.0% |
| bge | followUp | 7 | 100.0% | 0.893 | 100.0% |
| bge | hybrid | 5 | 60.0% | 0.483 | 60.0% |
| bge | list | 7 | 57.1% | 0.500 | 57.1% |
| bge | single | 18 | 94.4% | 0.912 | 94.4% |
| bge8 | tất cả | 42 | 81.0% | 0.756 | 81.0% |
| bge8 | compare | 5 | 60.0% | 0.633 | 60.0% |
| bge8 | followUp | 7 | 100.0% | 0.893 | 100.0% |
| bge8 | hybrid | 5 | 60.0% | 0.483 | 60.0% |
| bge8 | list | 7 | 57.1% | 0.500 | 57.1% |
| bge8 | single | 18 | 94.4% | 0.912 | 94.4% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 32 | 87.5% | 0.844 | 87.5% |
| none | compare | 5 | 60.0% | 0.633 | 60.0% |
| none | followUp | 5 | 100.0% | 1.000 | 100.0% |
| none | hybrid | 4 | 75.0% | 0.604 | 75.0% |
| none | single | 18 | 94.4% | 0.912 | 94.4% |
| bge | tất cả | 32 | 87.5% | 0.844 | 87.5% |
| bge | compare | 5 | 60.0% | 0.633 | 60.0% |
| bge | followUp | 5 | 100.0% | 1.000 | 100.0% |
| bge | hybrid | 4 | 75.0% | 0.604 | 75.0% |
| bge | single | 18 | 94.4% | 0.912 | 94.4% |
| bge8 | tất cả | 32 | 87.5% | 0.844 | 87.5% |
| bge8 | compare | 5 | 60.0% | 0.633 | 60.0% |
| bge8 | followUp | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | hybrid | 4 | 75.0% | 0.604 | 75.0% |
| bge8 | single | 18 | 94.4% | 0.912 | 94.4% |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 47 | 0 | 0 | 1 | 99.0% (n=37) | 85.1% (n=47) | 94.4% (n=18) | 76.6% |
| compare | 5 | 0 | 0 | 0 | 100.0% (n=4) | 80.0% (n=5) | 100.0% (n=3) | 80.0% |
| followUp | 7 | 0 | 0 | 0 | 95.2% (n=7) | 92.9% (n=7) | 100.0% (n=3) | 85.7% |
| hybrid | 5 | 0 | 0 | 0 | 100.0% (n=4) | 80.0% (n=5) | 75.0% (n=4) | 80.0% |
| list | 7 | 0 | 0 | 1 | 98.8% (n=4) | 50.0% (n=7) | — (n=0) | 100.0% |
| noData | 1 | 0 | 0 | 0 | — (n=0) | 100.0% (n=1) | — (n=0) | 100.0% |
| outOfScope | 3 | 0 | 0 | 0 | — (n=0) | 100.0% (n=3) | — (n=0) | 100.0% |
| single | 18 | 0 | 0 | 0 | 100.0% (n=18) | 97.2% (n=18) | 100.0% (n=8) | 55.6% |
| stale | 1 | 0 | 0 | 0 | — (n=0) | 50.0% (n=1) | — (n=0) | 100.0% |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| noData | 1/1 |
| outOfScope | 3/3 |
| stale | 1/1 |
| **Từ chối đúng, tổng** | 5/5 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 5/5 |
| Từ chối nhầm câu có đáp án | 4/42 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 47 | 6.0 s | 20.5 s |
| firstToken:canned | 3 | 1.0 s | 1.4 s |
| firstToken:rag | 32 | 7.7 s | 22.6 s |
| firstToken:sql | 12 | 1.8 s | 3.4 s |
| total | 47 | 6.1 s | 20.5 s |
| total:canned | 3 | 1.0 s | 1.4 s |
| total:rag | 32 | 7.7 s | 22.7 s |
| total:sql | 12 | 1.9 s | 3.6 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 47 | 0 | 41958 | 22660 | 0.01529 USD |
| generate | openai/gpt-oss-20b | 44 | 0 | 99080 | 23628 | 0.02535 USD |
| judge | qwen/qwen3.8-27b | 44 | 44 | 0 | 0 | — |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00086 USD. Cả lượt, kể cả lần chạy lại và giám khảo: —. Giá Groq ngày 2026-12-22.
