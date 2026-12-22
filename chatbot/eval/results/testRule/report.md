# Kết quả eval: testRule

Tiến độ: understand 96/96 · retrieve 96/96 · rerank 0/96 · generate 96/96 · judge 20/96. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 83 | 4.8% | 0.042 | 4.8% |
| none | compare | 10 | 0.0% | 0.000 | 0.0% |
| none | followUp | 13 | 0.0% | 0.000 | 0.0% |
| none | hybrid | 10 | 0.0% | 0.000 | 0.0% |
| none | list | 13 | 15.4% | 0.154 | 15.4% |
| none | missingField | 2 | 0.0% | 0.000 | 0.0% |
| none | single | 35 | 5.7% | 0.042 | 5.7% |
| bge | tất cả | 83 | 4.8% | 0.042 | 4.8% |
| bge | compare | 10 | 0.0% | 0.000 | 0.0% |
| bge | followUp | 13 | 0.0% | 0.000 | 0.0% |
| bge | hybrid | 10 | 0.0% | 0.000 | 0.0% |
| bge | list | 13 | 15.4% | 0.154 | 15.4% |
| bge | missingField | 2 | 0.0% | 0.000 | 0.0% |
| bge | single | 35 | 5.7% | 0.042 | 5.7% |
| bge8 | tất cả | 83 | 4.8% | 0.042 | 4.8% |
| bge8 | compare | 10 | 0.0% | 0.000 | 0.0% |
| bge8 | followUp | 13 | 0.0% | 0.000 | 0.0% |
| bge8 | hybrid | 10 | 0.0% | 0.000 | 0.0% |
| bge8 | list | 13 | 15.4% | 0.154 | 15.4% |
| bge8 | missingField | 2 | 0.0% | 0.000 | 0.0% |
| bge8 | single | 35 | 5.7% | 0.042 | 5.7% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 0 | — | — | — |
| bge | tất cả | 0 | — | — | — |
| bge8 | tất cả | 0 | — | — | — |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 96 | 0 | 0 | 18 | 100.0% (n=2) | 8.3% (n=96) | 8.1% (n=37) | 19.8% |
| compare | 10 | 0 | 0 | 0 | — (n=0) | 0.0% (n=10) | 0.0% (n=7) | 0.0% |
| followUp | 13 | 0 | 0 | 4 | — (n=0) | 0.0% (n=13) | 0.0% (n=5) | 23.1% |
| greeting | 1 | 0 | 0 | 0 | — (n=0) | 0.0% (n=1) | — (n=0) | 0.0% |
| hybrid | 10 | 0 | 0 | 2 | — (n=0) | 0.0% (n=10) | 0.0% (n=10) | 0.0% |
| list | 13 | 0 | 0 | 1 | 100.0% (n=2) | 15.4% (n=13) | — (n=0) | 23.1% |
| missingField | 2 | 0 | 0 | 1 | — (n=0) | 0.0% (n=2) | — (n=0) | 50.0% |
| noData | 3 | 0 | 0 | 0 | — (n=0) | 0.0% (n=3) | — (n=0) | 0.0% |
| outOfScope | 6 | 0 | 0 | 0 | — (n=0) | 100.0% (n=6) | — (n=0) | 100.0% |
| single | 35 | 0 | 0 | 10 | — (n=0) | 0.0% (n=35) | 20.0% (n=15) | 17.1% |
| stale | 3 | 0 | 0 | 0 | — (n=0) | 0.0% (n=3) | — (n=0) | 0.0% |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| missingField | 1/2 |
| noData | 3/3 |
| outOfScope | 6/6 |
| stale | 3/3 |
| **Từ chối đúng, tổng** | 13/14 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 13/14 |
| Từ chối nhầm câu có đáp án | 63/82 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 96 | 0.0 s | 0.0 s |
| firstToken:canned | 76 | 0.0 s | 0.0 s |
| firstToken:sql | 20 | 0.0 s | 0.0 s |
| total | 96 | 0.0 s | 0.0 s |
| total:canned | 76 | 0.0 s | 0.0 s |
| total:sql | 20 | 0.0 s | 0.0 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 96 | 96 | 0 | 0 | — |
| generate | openai/gpt-oss-20b | 20 | 20 | 0 | 0 | — |
| judge | qwen/qwen3.8-27b | 20 | 0 | 48036 | 1456 | 0.04425 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình —. Cả lượt, kể cả lần chạy lại và giám khảo: —. Giá Groq ngày 2026-12-22.
