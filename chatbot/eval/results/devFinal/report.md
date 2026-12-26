# Kết quả eval: devFinal

Tiến độ: understand 47/47 · retrieve 47/47 · rerank 47/47 · generate 47/47 · judge 44/47. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 42 | 92.9% | 0.909 | 91.7% |
| none | compare | 5 | 80.0% | 0.800 | 70.0% |
| none | followUp | 7 | 100.0% | 1.000 | 100.0% |
| none | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| none | list | 7 | 85.7% | 0.786 | 85.7% |
| none | single | 18 | 94.4% | 0.926 | 94.4% |
| bge | tất cả | 42 | 92.9% | 0.921 | 91.7% |
| bge | compare | 5 | 80.0% | 0.800 | 70.0% |
| bge | followUp | 7 | 100.0% | 1.000 | 100.0% |
| bge | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| bge | list | 7 | 85.7% | 0.786 | 85.7% |
| bge | single | 18 | 94.4% | 0.954 | 94.4% |
| bge8 | tất cả | 42 | 92.9% | 0.921 | 91.7% |
| bge8 | compare | 5 | 80.0% | 0.800 | 70.0% |
| bge8 | followUp | 7 | 100.0% | 1.000 | 100.0% |
| bge8 | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | list | 7 | 85.7% | 0.786 | 85.7% |
| bge8 | single | 18 | 94.4% | 0.954 | 94.4% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 32 | 93.8% | 0.927 | 92.2% |
| none | compare | 5 | 80.0% | 0.800 | 70.0% |
| none | followUp | 5 | 100.0% | 1.000 | 100.0% |
| none | hybrid | 4 | 100.0% | 1.000 | 100.0% |
| none | single | 18 | 94.4% | 0.926 | 94.4% |
| bge | tất cả | 32 | 93.8% | 0.943 | 92.2% |
| bge | compare | 5 | 80.0% | 0.800 | 70.0% |
| bge | followUp | 5 | 100.0% | 1.000 | 100.0% |
| bge | hybrid | 4 | 100.0% | 1.000 | 100.0% |
| bge | single | 18 | 94.4% | 0.954 | 94.4% |
| bge8 | tất cả | 32 | 93.8% | 0.943 | 92.2% |
| bge8 | compare | 5 | 80.0% | 0.800 | 70.0% |
| bge8 | followUp | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | hybrid | 4 | 100.0% | 1.000 | 100.0% |
| bge8 | single | 18 | 94.4% | 0.954 | 94.4% |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 47 | 0 | 0 | 0 | 99.6% (n=41) | 91.5% (n=47) | 100.0% (n=18) | 76.6% |
| compare | 5 | 0 | 0 | 0 | 96.9% (n=4) | 70.0% (n=5) | 100.0% (n=3) | 80.0% |
| followUp | 7 | 0 | 0 | 0 | 100.0% (n=7) | 100.0% (n=7) | 100.0% (n=3) | 85.7% |
| hybrid | 5 | 0 | 0 | 0 | 100.0% (n=5) | 100.0% (n=5) | 100.0% (n=4) | 80.0% |
| list | 7 | 0 | 0 | 0 | 99.2% (n=6) | 64.3% (n=7) | — (n=0) | 100.0% |
| noData | 1 | 0 | 0 | 0 | — (n=0) | 100.0% (n=1) | — (n=0) | 100.0% |
| outOfScope | 3 | 0 | 0 | 0 | — (n=0) | 100.0% (n=3) | — (n=0) | 100.0% |
| single | 18 | 0 | 0 | 0 | 100.0% (n=18) | 100.0% (n=18) | 100.0% (n=8) | 55.6% |
| stale | 1 | 0 | 0 | 0 | 100.0% (n=1) | 100.0% (n=1) | — (n=0) | 100.0% |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| noData | 1/1 |
| outOfScope | 3/3 |
| stale | 0/1 |
| **Từ chối đúng, tổng** | 4/5 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 5/5 |
| Từ chối nhầm câu có đáp án | 2/42 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 47 | 1.7 s | 9.8 s |
| firstToken:canned | 3 | 1.0 s | 1.4 s |
| firstToken:rag | 32 | 1.8 s | 10.4 s |
| firstToken:sql | 12 | 1.4 s | 2.8 s |
| total | 47 | 1.8 s | 9.8 s |
| total:canned | 3 | 1.0 s | 1.4 s |
| total:rag | 32 | 1.9 s | 10.5 s |
| total:sql | 12 | 1.6 s | 2.9 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 47 | 0 | 41958 | 22660 | 0.01529 USD |
| generate | openai/gpt-oss-20b | 44 | 0 | 95082 | 23900 | 0.02477 USD |
| judge | qwen/qwen3.8-27b | 44 | 0 | 65515 | 6906 | 0.08004 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình 0.00085 USD. Cả lượt, kể cả lần chạy lại và giám khảo: 0.12009 USD. Giá Groq ngày 2026-12-22.
