# Kết quả eval: devRaw

Tiến độ: understand 47/47 · retrieve 47/47 · rerank 47/47 · generate 0/47 · judge 0/47. Cấu hình ở `config.json`.

## Truy xuất, mọi câu có học bổng đúng

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 42 | 85.7% | 0.778 | 84.5% |
| none | compare | 5 | 100.0% | 1.000 | 90.0% |
| none | followUp | 7 | 57.1% | 0.333 | 57.1% |
| none | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| none | list | 7 | 71.4% | 0.548 | 71.4% |
| none | single | 18 | 94.4% | 0.917 | 94.4% |
| bge | tất cả | 42 | 88.1% | 0.800 | 88.1% |
| bge | compare | 5 | 100.0% | 1.000 | 100.0% |
| bge | followUp | 7 | 57.1% | 0.298 | 57.1% |
| bge | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| bge | list | 7 | 71.4% | 0.500 | 71.4% |
| bge | single | 18 | 100.0% | 1.000 | 100.0% |
| bge8 | tất cả | 42 | 85.7% | 0.788 | 85.7% |
| bge8 | compare | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | followUp | 7 | 57.1% | 0.298 | 57.1% |
| bge8 | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | list | 7 | 71.4% | 0.571 | 71.4% |
| bge8 | single | 18 | 94.4% | 0.944 | 94.4% |

## Truy xuất, chỉ câu đi qua nhánh RAG

| Cấu hình | Loại câu | Số câu | hit@5 | MRR@10 | recall@5 |
| --- | --- | --- | --- | --- | --- |
| none | tất cả | 42 | 85.7% | 0.778 | 84.5% |
| none | compare | 5 | 100.0% | 1.000 | 90.0% |
| none | followUp | 7 | 57.1% | 0.333 | 57.1% |
| none | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| none | list | 7 | 71.4% | 0.548 | 71.4% |
| none | single | 18 | 94.4% | 0.917 | 94.4% |
| bge | tất cả | 42 | 88.1% | 0.800 | 88.1% |
| bge | compare | 5 | 100.0% | 1.000 | 100.0% |
| bge | followUp | 7 | 57.1% | 0.298 | 57.1% |
| bge | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| bge | list | 7 | 71.4% | 0.500 | 71.4% |
| bge | single | 18 | 100.0% | 1.000 | 100.0% |
| bge8 | tất cả | 42 | 85.7% | 0.788 | 85.7% |
| bge8 | compare | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | followUp | 7 | 57.1% | 0.298 | 57.1% |
| bge8 | hybrid | 5 | 100.0% | 1.000 | 100.0% |
| bge8 | list | 7 | 71.4% | 0.571 | 71.4% |
| bge8 | single | 18 | 94.4% | 0.944 | 94.4% |
