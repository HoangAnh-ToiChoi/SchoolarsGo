# chatbot/: chatbot RAG tư vấn học bổng

FastAPI + LangGraph, Python 3.11, quản lý bằng uv (cùng cách với `ai/`). Thiết kế: `docs/plans/ragChatbot.md`, kế hoạch: `docs/plans/ragChatbotPart1Plan.md`, minh chứng số liệu: `docs/evidence/`.

## Chạy

```bash
cd chatbot
uv sync
cp .env.example .env   # điền CHATBOT_KEY, PG_PASSWORD
```

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `CHATBOT_MODE` | `mock` | `mock`: không gọi Ollama, Qdrant, mạng ngoài. `live` thêm ở Đợt B |
| `CHATBOT_KEY` | (bắt buộc) | khóa HMAC chung với Express; thiếu thì không khởi động |
| `DATABASE_URL` | | Postgres local (lệnh `migrate`) |

## Test

```bash
CHATBOT_MODE=mock uv run pytest -q
uv run ruff check . && uv run ruff format --check .
```

## Cấu trúc

| Đường dẫn | Việc |
|---|---|
| `chatbot/config.py` | đọc biến môi trường |
| `chatbot/schemas.py` | kiểu dữ liệu hợp đồng (Pydantic, `extra="ignore"`) |
| `chatbot/retrieval/`, `chatbot/data/` | truy xuất, làm sạch / chunk / encode: Đợt B |

## Quyết định tạm

Những điểm tài liệu chưa nói, đã chọn phương án đơn giản nhất. Đổi thì sửa ở đây và trong code.

1. `config`, `schemas`, `graph`, `cli` là một file mỗi thứ, không phải thư mục như bảng T1 ghi: chưa đủ nội dung để tách.
2. Request có thêm `history` (tối đa 12 tin = 6 lượt), theo cập nhật 21/12: lịch sử nằm ở Supabase, Express gửi kèm.
