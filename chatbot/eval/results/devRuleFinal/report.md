# Kết quả eval: devRuleFinal

Tiến độ: understand 47/47 · retrieve 47/47 · rerank 0/47 · generate 47/47 · judge 18/47. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 42 | 4.8% | 0.017 | 4.8% |
| none | compare | 5 | 0.0% | 0.000 | 0.0% |
| none | followUp | 7 | 0.0% | 0.000 | 0.0% |
| none | hybrid | 5 | 0.0% | 0.000 | 0.0% |
| none | list | 7 | 14.3% | 0.071 | 14.3% |
| none | single | 18 | 5.6% | 0.011 | 5.6% |
| bge | tất cả | 42 | 4.8% | 0.017 | 4.8% |
| bge | compare | 5 | 0.0% | 0.000 | 0.0% |
| bge | followUp | 7 | 0.0% | 0.000 | 0.0% |
| bge | hybrid | 5 | 0.0% | 0.000 | 0.0% |
| bge | list | 7 | 14.3% | 0.071 | 14.3% |
| bge | single | 18 | 5.6% | 0.011 | 5.6% |
| bge8 | tất cả | 42 | 4.8% | 0.017 | 4.8% |
| bge8 | compare | 5 | 0.0% | 0.000 | 0.0% |
| bge8 | followUp | 7 | 0.0% | 0.000 | 0.0% |
| bge8 | hybrid | 5 | 0.0% | 0.000 | 0.0% |
| bge8 | list | 7 | 14.3% | 0.071 | 14.3% |
| bge8 | single | 18 | 5.6% | 0.011 | 5.6% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 0 | — | — | — |
| bge | tất cả | 0 | — | — | — |
| bge8 | tất cả | 0 | — | — | — |

## Câu trả lời

| Loại câu | Số câu | Lỗi | Chưa chấm | Thiếu khẳng định | Faithfulness | Độ đúng | Đúng giá trị | Đúng ý định |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tất cả | 47 | 0 | 0 | 15 | 100.0% (n=1) | 7.4% (n=47) | 0.0% (n=18) | 25.5% |
| compare | 5 | 0 | 0 | 1 | — (n=0) | 0.0% (n=5) | 0.0% (n=3) | 0.0% |
| followUp | 7 | 0 | 0 | 1 | — (n=0) | 0.0% (n=7) | 0.0% (n=3) | 14.3% |
| hybrid | 5 | 0 | 0 | 2 | — (n=0) | 0.0% (n=5) | 0.0% (n=4) | 0.0% |
| list | 7 | 0 | 0 | 1 | 100.0% (n=1) | 7.1% (n=7) | — (n=0) | 28.6% |
| noData | 1 | 0 | 0 | 0 | — (n=0) | 0.0% (n=1) | — (n=0) | 0.0% |
| outOfScope | 3 | 0 | 0 | 0 | — (n=0) | 100.0% (n=3) | — (n=0) | 100.0% |
| single | 18 | 0 | 0 | 9 | — (n=0) | 0.0% (n=18) | 0.0% (n=8) | 27.8% |
| stale | 1 | 0 | 0 | 1 | — (n=0) | 0.0% (n=1) | — (n=0) | 100.0% |

| Từ chối | Số câu từ chối / đã chấm |
| --- | --- |
| noData | 1/1 |
| outOfScope | 3/3 |
| stale | 0/1 |
| **Từ chối đúng, tổng** | 4/5 |
| **Xử lý đúng câu không có đáp án** (từ chối, hoặc nói đúng là đã hết hạn) | 4/5 |
| Từ chối nhầm câu có đáp án | 27/42 |

## Độ trễ (ghép từ các bước)

| Độ trễ | Số lượt | p50 | p95 |
| --- | --- | --- | --- |
| firstToken | 47 | 0.0 s | 0.0 s |
| firstToken:canned | 29 | 0.0 s | 0.0 s |
| firstToken:sql | 18 | 0.0 s | 0.1 s |
| total | 47 | 0.0 s | 0.0 s |
| total:canned | 29 | 0.0 s | 0.0 s |
| total:sql | 18 | 0.0 s | 0.1 s |

Không tính 0 lượt dính 429 và 0 lượt lỗi.

## Chi phí LLM theo giá niêm yết

| Bước | Model | Số câu gọi LLM | Thiếu số token | Token vào | Token ra | USD |
| --- | --- | --- | --- | --- | --- | --- |
| understand | openai/gpt-oss-20b | 47 | 47 | 0 | 0 | — |
| generate | openai/gpt-oss-20b | 18 | 18 | 0 | 0 | — |
| judge | qwen/qwen3.8-27b | 18 | 0 | 42982 | 1311 | 0.03963 USD |

Trả lời một câu (hiểu câu hỏi + trả lời): trung bình —. Cả lượt, kể cả lần chạy lại và giám khảo: —. Giá Groq ngày 2026-12-22.
