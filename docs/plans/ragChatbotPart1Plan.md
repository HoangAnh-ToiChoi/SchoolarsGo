# Chatbot RAG — Kế hoạch Phần 1: hạ tầng + nạp dữ liệu

Thiết kế: `docs/plans/ragChatbot.md` (đọc khung "Cập nhật 21/12/2026" ở đầu trước). Phần 1 = tuần 1. Xong khi: **truy vấn thử trả đúng chunk**, có số đo spike RAM / độ trễ / SSE, và đã bắt đầu bộ câu hỏi chuẩn.

## 0. Quy ước chung

- Nhánh `feat/chatbotPart1` tạo từ `upstream/dev`, worktree riêng `~/sgChatbot`. Mỗi nhóm việc (T1…T9) một hoặc vài commit `feat|chore|test|docs: …` tiếng Việt. Không merge vào `dev` khi chưa có người duyệt.
- `chatbot/`: Python 3.11, quản lý bằng `uv`, ruff + pytest, giống `ai/`. Không viết logic trong notebook: notebook Colab chỉ clone repo, đọc secrets, gọi lệnh `uv run python -m chatbot.<lệnh>`.
- Mọi khóa đọc từ biến môi trường; `chatbot/.env.example` liệt kê đủ, `.env` trong `.gitignore`.
- `CHATBOT_MODE=mock` chạy được không cần Ollama, Qdrant, mạng ngoài: dùng cho CI và cho FE / Express làm song song.
- Mỗi lần chạy có số liệu (encode, spike, truy vấn thử) ghi minh chứng theo `docs/evidence/README.md`.

## 1. Việc

| # | Việc | Ra | Xong khi |
|---|---|---|---|
| T1 | Khung `chatbot/` | `pyproject.toml`, `uv.lock`, `chatbot/{config,schemas,graph,nodes,retrieval,data,cli}/`, `tests/`, `README.md`, `.env.example` | `uv run ruff check .` và `uv run pytest -q` xanh với `CHATBOT_MODE=mock` |
| T2 | LangGraph khung | Đồ thị đủ node `queue → understand → route → (greeting \| outOfScope \| sql \| rag \| hybrid) → generate → done`, state có kiểu (Pydantic/TypedDict); mỗi node có bản mock | Test chạy hết đồ thị ở mock cho 5 ý định, ra đúng chuỗi sự kiện SSE |
| T3 | Hợp đồng `contracts/chat/` + FastAPI | `chatRequest.json`, `sse.ai.txt`, `sse.basic.txt`, `sse.queue.txt`, `sse.error.txt`, `health.json`; `GET /health`, `POST /v1/chat` (SSE), kiểm HMAC `x-signature` = HMAC-SHA256(`timestamp.userId.sha256(body)`), lệch > 60 s → 401 | Test hợp đồng: server mock phát đúng các file mẫu; chữ ký sai / cũ → 401 |
| T4 | Docker Qdrant + Postgres | `chatbot/docker-compose.yml`: Qdrant (`mem_limit` 768m), Postgres 16 (`mem_limit` 384m), volume riêng; migration idempotent cho `scholarships` (bản chép), `programs`, `question_samples`, `sync_state` | `docker compose up -d` + `uv run python -m chatbot.cli migrate` chạy 2 lần không lỗi |
| T5 | Nguồn dữ liệu tạm | `backend/scripts/exportScholarships.js`: đọc DB qua cấu hình sẵn có (rào `--allow-remote` như các script khác), chỉ cột công khai (`id, slug, title, provider, country, university, degree, field_of_study, amount, currency, coverage, deadline, intake, language, min_gpa, min_ielts, summary, eligibility, requirements, benefits, application_url, source_url, is_active, admin_locked_at, updated_at`), xuất JSONL. Phần 2 thay bằng route nội bộ Express `/internal/scholarships/changes` cùng định dạng | Chạy được trên LAB (`docs/lab.md`); file mẫu 20 dòng đưa vào `chatbot/tests/fixtures/` |
| T6 | Làm sạch + chunk | `chatbot/data/clean.py` theo mục 5 "Làm sạch tài liệu" (NFC, bỏ rác cào, bỏ văn bản ẩn, bỏ trùng hash, `needs_review`, `cleanVersion`); `chunk.py` theo khối có breadcrumb; lọc "còn mở" theo đúng luật `utils/scholarshipFilter.onlyOpen` (ghi lại luật trong code + test) | Test hồi quy trên 10–20 mẫu trước / sau; xuất `chunks.parquet` |
| T7 | Cẩm nang | `chatbot/handbook/*.md`: tạo khung 5 bài (visa, IELTS, hồ sơ, bài luận, thư giới thiệu) có mục "Nguồn tham khảo"; nội dung do nhóm viết | Chunk được theo heading |
| T8 | Encode + nạp | `chatbot/cli encode` (bge-m3 dense + sparse, ghim revision, chuẩn hóa vector) chạy được trên cả laptop (ít bản ghi) và Colab (notebook `notebooks/encode.ipynb` chỉ gọi lệnh); trao đổi parquet qua dataset HF riêng tư; `cli load` nạp Qdrant (vector `dense` 1024 cosine + `sparse`, payload index `country, degree, kind, scholarshipId`) | Kiểm cosine của 5 chunk mẫu laptop vs Colab lệch < 1e-3; 10 truy vấn thử trả đúng chunk (ghi minh chứng) |
| T9 | Spike tuần 1 | `chatbot/cli spike`: tải Ollama model ≤ 4B Q4 + bge-m3 + reranker cùng lúc, chạy 20 câu, đo RAM đỉnh, thời gian từng bước, thời gian tới token đầu; thử SSE qua domain Vercel thật bằng route Express tạm phát 10 sự kiện cách 1 s | Bảng số đo ghi vào `ragChatbot.md` mục 8 + minh chứng. Không đạt (swap hoặc > 8 s) → bật phương án sinh trên Groq (`LLM_BASE_URL`) |

Song song từ T1: bắt đầu `chatbot/eval/goldset.jsonl` (mỗi dòng: câu hỏi hoặc chuỗi lượt, ý định, id chunk / học bổng đúng, câu trả lời mẫu), mục tiêu 30 câu cuối tuần 1.

## 2. Thứ tự giao cho agent

1. **Đợt A:** T1 → T2 → T3 → T4 (khung, chạy được ở mock, CI xanh).
2. **Đợt B:** T5 → T6 → T7 → T8 (dữ liệu tới Qdrant).
3. **Đợt C:** T9 (cần người ở máy: đóng bớt ứng dụng, quan sát Activity Monitor).

Sau mỗi đợt: chạy ruff + pytest, báo lại kết quả, commit, push nhánh lên fork `origin`.

## 3. Không làm ở Phần 1

Phần Express `/chatAi`, FE `/chat`, ngrok, Langfuse, eval bằng Groq (Phần 2–3); `programs` crawl (Phần 4); LoRA (Phần 5).
