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
| `chatbot/graph.py`, `chatbot/state.py` | đồ thị LangGraph `queue → understand → route → (greeting \| outOfScope \| sql \| rag \| sql + rag) → generate → done` |
| `chatbot/nodes/` | các node; phần việc thật nằm trong `Deps` (`chatbot/deps.py`) |
| `chatbot/mock.py` | `Deps` bản mock: phân loại ý định bằng từ khóa, tài liệu mẫu cố định |
| `chatbot/chat_queue.py` | hàng đợi một câu một lúc, tối đa 3 người chờ |
| `chatbot/retrieval/`, `chatbot/data/` | truy xuất, làm sạch / chunk / encode: Đợt B |

## Quyết định tạm

Những điểm tài liệu chưa nói, đã chọn phương án đơn giản nhất. Đổi thì sửa ở đây và trong code.

1. `config`, `schemas`, `graph`, `cli` là một file mỗi thứ, không phải thư mục như bảng T1 ghi: chưa đủ nội dung để tách.
2. Request có thêm `history` (tối đa 12 tin = 6 lượt), theo cập nhật 21/12: lịch sử nằm ở Supabase, Express gửi kèm.
3. Câu lai (`hybrid`) không có node riêng: `route` rẽ cùng lúc sang `sql` và `rag`, `generate` gộp. Nguồn trùng URL (SQL và RAG cùng một học bổng) dùng chung một số `[n]`.
4. Không dùng checkpointer: lịch sử ở Supabase (cập nhật 21/12), mỗi request mang theo `history`.
5. `done` = `{ conversationId, intent }`: `conversationId` lấy lại từ request; `messageId` do Express tạo khi lưu vào Supabase.
6. Nguồn loại `scholarship` dùng đường dẫn trong app (`/scholarships/<slug>`), FE mở trang chi tiết; loại khác dùng URL gốc.
