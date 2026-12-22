# Kết quả eval: dev

Tiến độ: understand 22/47 · retrieve 15/47 · rerank 15/47 · generate 3/47 · judge 2/47. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 12 | 83.3% | 0.833 | 83.3% |
| none | compare | 1 | 0.0% | 0.000 | 0.0% |
| none | followUp | 2 | 100.0% | 1.000 | 100.0% |
| none | hybrid | 1 | 0.0% | 0.000 | 0.0% |
| none | list | 3 | 100.0% | 1.000 | 100.0% |
| none | single | 5 | 100.0% | 1.000 | 100.0% |
| bge | tất cả | 12 | 83.3% | 0.833 | 83.3% |
| bge | compare | 1 | 0.0% | 0.000 | 0.0% |
| bge | followUp | 2 | 100.0% | 1.000 | 100.0% |
| bge | hybrid | 1 | 0.0% | 0.000 | 0.0% |
| bge | list | 3 | 100.0% | 1.000 | 100.0% |
| bge | single | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | tất cả | 12 | 83.3% | 0.833 | 83.3% |
| bge8 | compare | 1 | 0.0% | 0.000 | 0.0% |
| bge8 | followUp | 2 | 100.0% | 1.000 | 100.0% |
| bge8 | hybrid | 1 | 0.0% | 0.000 | 0.0% |
| bge8 | list | 3 | 100.0% | 1.000 | 100.0% |
| bge8 | single | 5 | 100.0% | 1.000 | 100.0% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 7 | 85.7% | 0.857 | 85.7% |
| none | compare | 1 | 0.0% | 0.000 | 0.0% |
| none | followUp | 1 | 100.0% | 1.000 | 100.0% |
| none | single | 5 | 100.0% | 1.000 | 100.0% |
| bge | tất cả | 7 | 85.7% | 0.857 | 85.7% |
| bge | compare | 1 | 0.0% | 0.000 | 0.0% |
| bge | followUp | 1 | 100.0% | 1.000 | 100.0% |
| bge | single | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | tất cả | 7 | 85.7% | 0.857 | 85.7% |
| bge8 | compare | 1 | 0.0% | 0.000 | 0.0% |
| bge8 | followUp | 1 | 100.0% | 1.000 | 100.0% |
| bge8 | single | 5 | 100.0% | 1.000 | 100.0% |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 3 | 0 | 1 | 0 | 100.0% (n=2) | 100.0% (n=2) | 66.7% |
| list | 2 | 0 | 1 | 0 | 100.0% (n=1) | 100.0% (n=1) | 100.0% |
| single | 1 | 0 | 0 | 0 | 100.0% (n=1) | 100.0% (n=1) | 0.0% |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| **Từ chối đúng, tổng** | 0/0 |
| Từ chối nhầm câu có đáp án | 0/2 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 3 | 3.4 s | 13.9 s |
| firstToken:rag | 1 | 13.9 s | 13.9 s |
| firstToken:sql | 2 | 1.9 s | 3.4 s |
| total | 3 | 3.6 s | 13.9 s |
| total:rag | 1 | 13.9 s | 13.9 s |
| total:sql | 2 | 2.2 s | 3.6 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.
