# ai/: dịch vụ xếp hạng học bổng

FastAPI, Python 3.11, quản lý bằng uv. Hợp đồng: `docs/rankContract.md`, file mẫu: `contracts/rank/`.

## Chạy

```bash
cd ai
uv sync
RANK_KEY=dev-key uv run uvicorn app.main:create_app_from_env --factory --port 8001
```

Chạy cùng MCP server trên máy này: dùng chung `RANK_KEY` trong `chatbot/.env.mcp`. Lệnh đọc khóa thẳng vào biến môi trường nên khóa không hiện ra màn hình hay lịch sử lệnh; đừng `echo` nó.

```bash
RANK_KEY="$(sed -n 's/^RANK_KEY=//p' ../chatbot/.env.mcp)" \
  uv run uvicorn app.main:create_app_from_env --factory --host 127.0.0.1 --port 8001
```

Production (giới hạn kết nối đồng thời và giữ kết nối rảnh, chống kết nối chậm chiếm chỗ):

```bash
uvicorn app.main:create_app_from_env --factory --port 8001 --limit-concurrency 20 --timeout-keep-alive 5
```

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `RANK_KEY` | (bắt buộc) | khóa nội bộ; thiếu thì không khởi động |
| `RANK_MODEL` | `tfidf` | `tfidf` (cosine TF-IDF, IDF cố định), `mock` (chấm theo từ trùng, dùng cho test hợp đồng) hoặc `embed` (vector e5, cần cài và tải trước, xem dưới) |

### `RANK_MODEL=embed`

Model `intfloat/multilingual-e5-small` chạy bằng ONNX, ghim revision trong `app/rankers/embed_model.py`. Ngành viết bằng tiếng Việt thì model nghiêng về tiêu đề tiếng Việt, kể cả khi khác ngành; nên gửi tên ngành tiếng Anh. Cài và tải một lần (khoảng 490 MB, vào bộ nhớ đệm của Hugging Face):

```bash
uv sync --extra embed
uv run --extra embed python -m scripts.download_embed
```

- Lúc khởi động và lúc chạy test không tự tải. Đang nạp, chưa cài hoặc chưa tải thì `/health` trả `ready: false`, `/v1/rank` trả 503 và bên gọi dùng cách dự phòng.
- `uv run` không kèm `--extra embed` có thể gỡ nhóm này ra; chạy lại `uv sync --extra embed`.
- Vector được nhớ theo `contentHash` và ghi sau mỗi 16 mục, nên lượt đầu bị cắt giờ thì lượt sau làm tiếp phần còn lại.
- RAM đỉnh đo trên MacBook M2 8 GB ngày 25/12/2026, chấm 2 lô x 200 học bổng: maximum resident set size 929 MiB, peak memory footprint 1,15 GiB.

## Bảng đo xếp hạng (`experiments/`)

So bốn cách chấm trên cùng tập ứng viên của công cụ `recommendScholarships`. Quy tắc: `docs/build/mcpServer/spec.md` mục 4.6. Ảnh chụp học bổng và trang gán nhãn nằm ở `data/`, git bỏ qua.

```bash
(cd ../chatbot && uv run --env-file .env.mcp python -m scripts.rank_snapshot)   # 1. chụp học bổng, chỉ đọc
(cd ../ScholarGo-api && node --import ./register.js --experimental-test-module-mocks \
  ../ai/experiments/rulesTop5.mjs > ../ai/data/rulesTop5.json)                  # 2. phương án 0
uv run --extra embed python -m experiments.run_top5                             # 3. top5.json, config.json
uv run python -m experiments.build_page                                         # 4. data/ganNhan.html
uv run python experiments/report.py --top5 experiments/top5.json --labels experiments/labels.json
```

Bước 1–3 khóa cấu hình và phải commit trước khi gán nhãn. Đổi cấu hình sau khi có nhãn thì phải bổ sung nhãn cho học bổng mới lọt top 5.

### Kết quả đo

| Phương án | precision@5 trung bình |
|---|---|
| `mock` | 0,56 |
| `tfidf` | 0,62 |
| `embed` | 0,62 |
| Phương án 0 (luật của backend) | 0,66 |

`embed` không hơn phương án 0 được 0,1 nên `tfidf` là mặc định, theo quy tắc ở mục 4.6. Nhãn do AI (Claude) gán trên 10 hồ sơ giả, chủ dự án chấp nhận dùng nguyên bản, chưa soát từng dòng; khoảng 19 trong 125 dòng là ngành gần chứ không trùng nên số đo còn nhiễu.

Số 0,66 của phương án 0 đo ngày 25/12/2026, trước commit `d6df296b` của nhóm. Commit đó đổi cách so chữ mà luật của backend dùng (từ ngắn như `it`, `ai` phải trùng nguyên từ), nên đo lại có thể ra số khác.

## Test

```bash
uv run pytest -q
uv run ruff check . && uv run ruff format --check .
```

## Quy ước

- Python theo PEP 8. Tên trường Pydantic giữ đúng tên JSON của hợp đồng (`contentHash`, `minGpa4`).
- Không ghi nội dung hồ sơ vào log (có test `test_log_has_request_id_but_no_profile_text`).
- Ranker mới: một file trong `app/rankers/`, kế thừa `Ranker` (`base.py`), đăng ký trong `app/rankers/__init__.py`.
- `app/rankers/tfidfIdf.json` là file sinh ra bởi `uv run python -m scripts.build_idf`, không sửa tay. Dựng lại thì điểm đổi: tăng số trong tên model. `tfidf` không hiểu nghĩa giữa tiếng Việt và tiếng Anh, bên gọi nên gửi ngành bằng tiếng Anh.
- File mẫu trong `contracts/rank/` chỉ đổi khi hợp đồng đổi (xem `docs/rankContract.md`).
