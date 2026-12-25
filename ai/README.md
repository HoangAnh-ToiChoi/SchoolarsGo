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
RANK_MODEL=tfidf RANK_KEY="$(sed -n 's/^RANK_KEY=//p' ../chatbot/.env.mcp)" \
  uv run uvicorn app.main:create_app_from_env --factory --host 127.0.0.1 --port 8001
```

Production (giới hạn kết nối đồng thời và giữ kết nối rảnh, chống kết nối chậm chiếm chỗ):

```bash
uvicorn app.main:create_app_from_env --factory --port 8001 --limit-concurrency 20 --timeout-keep-alive 5
```

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `RANK_KEY` | (bắt buộc) | khóa nội bộ; thiếu thì không khởi động |
| `RANK_MODEL` | `mock` | `mock` (chấm theo từ trùng) hoặc `tfidf` (cosine TF-IDF, IDF cố định). Cả hai không tải model |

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
