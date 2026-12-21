# Chatbot RAG — Kế hoạch Phần 2: pipeline lõi

Thiết kế: `docs/plans/ragChatbot.md` (khung "Cập nhật 21/12/2026" ở đầu, mục 3–8, Phụ lục B). Phần 1 xong ở `feat/chatbotPart1` (`d35008e`): dữ liệu tới Qdrant (149 chunk), spike T9 ghi ở mục 8. Phần 2 = tuần 2–3. **Xong khi:** người thử dùng được `/chat` từ web (bản preview), có trích nguồn, hiểu câu nối tiếp, laptop tắt thì về chế độ cơ bản; có số đo RAM / độ trễ thật của pipeline đầy đủ.

## 0. Quy ước và quyết định đầu vào

- Giữ quy ước Phần 1 (uv, ruff, pytest, `CHATBOT_MODE=mock` chạy không cần mạng, minh chứng theo `docs/evidence/README.md`). File code ≤ 160 dòng; tái sử dụng module có sẵn (`graph/`, `nodes/`, `retrieval/`, `llm/`, `data/`), không viết lại.
- **Sinh câu trả lời:** spike T9 không đạt đủ cổng (chỉ llama3.2 3b gần đạt) → theo luật trong khung cập nhật, **sinh qua Groq** bằng `LLM_BASE_URL` khi có khóa; `llama3.2:3b-instruct-q4_K_M` (Ollama, `num_ctx` 4096) là chế độ local chọn bằng cấu hình, cũng là mặc định khi chưa có khóa Groq. Không gắn code vào nhà cung cấp nào.
- **Rerank:** bge-reranker-v2-m3 chạy trên laptop **khi sinh ở Groq** (không có Ollama trong RAM); bật / tắt bằng `RERANK=bge|none`. A7 đo RAM bge-m3 + reranker để xác nhận; khi sinh local mặc định `none` (spike: cộng reranker sẽ swap).
- **Lưu trữ:** hội thoại, tin nhắn, đồng ý ở **Supabase qua Express**; laptop không giữ trạng thái người dùng, chỉ nhận 6 lượt gần nhất + hồ sơ rút gọn trong `chatRequest` (`contracts/chat/`).
- **Hợp đồng không đổi** (`contracts/chat/*` byte-for-byte); sự kiện SSE giữ nguyên tên. Thay đổi hợp đồng phải sửa file mẫu + test cả hai phía cùng commit.

## 1. Việc

### Đợt A — `chatbot/` live (nhánh `feat/chatbotPart1`, worktree `~/sgChatbot`)

| # | Việc | Ra | Xong khi |
|---|---|---|---|
| A1 | Cấu hình live | `settings`: `RERANK`, `LLM_JSON_MODE` (json_schema \| json_object), timeout LLM; `.env.example` thêm mẫu Groq (`LLM_BASE_URL=https://api.groq.com/openai/v1`, `LLM_API_KEY=` để trống); `factory.make_chat_deps` dựng `Deps` live | `CHATBOT_MODE=live` khởi động được với Ollama, test factory mock / live (không gọi mạng) |
| A2 | Bản chép `scholarships` vào Postgres local | `data/sync_db.py` + `cli syncDb`: upsert từ `scholarships.jsonl` (cùng file của `prepare`), chỉ cột công khai, ghi `sync_state` | Chạy 2 lần không nhân đôi; test với fixture 20 dòng trên Postgres thật nếu có `DATABASE_URL`, không thì bỏ qua |
| A3 | `understand` thật | `nodes`/`llm/understand.py`: 1 lần gọi LLM, output JSON theo schema `{rewrittenVi, queryEn, intent, filters}`; filters: `scholarshipId`, `country`, `degree`, `deadlineAfter`, `maxIelts`, `maxGpa`; đọc 6 lượt; "hợp với tôi" → `sql` với filters từ hồ sơ; câu so sánh → `rag`/`hybrid` nhiều học bổng; JSON hỏng → thử lại 1 lần → phân loại từ khóa (bản mock) | Test với LLM giả trả JSON đúng / sai / thiếu trường; 10 câu mẫu (có câu nối tiếp) phân loại đúng ý định |
| A4 | Nhánh SQL | `retrieval/sql_tools.py`: hàm cố định `deadlineOf`, `requirementsOf`, `amountOf`, `searchScholarships(filters)` trên Postgres local, câu SQL có tham số, chọn cột cụ thể, luật "còn mở" như `open_filter`, ngày theo giờ VN; kết quả → `Doc` (văn bản giống chunk keyInfo, `url` = `/scholarships/<slug>`) | Test SQL sinh đúng tham số, không nối chuỗi; test chạy thật khi có `DATABASE_URL` |
| A5 | Nhánh RAG live | `retrieval/rag_live.py`: encode 1 lô (câu gốc + `rewrittenVi` + `queryEn`) → `hybrid_search` có lọc metadata, gộp RRF ~20 ứng viên → rerank (`BgeReranker` hoặc giữ thứ tự) → 4–5 đoạn | Test với encoder mock + Qdrant `:memory:`; reranker thật chỉ test bằng model giả |
| A6 | Sinh + SSE live | `generate` gọi `OpenAICompatibleChat` (Groq hoặc Ollama); lỗi giữa chừng → sự kiện `error`; `done` kèm `model`; ghi `turn_metrics` (migration `002_turnMetrics.sql`: conversationId đã băm, `variant`, ý định, độ trễ từng node, token vào / ra, số lần gọi tool, model + revision, thời điểm) | `POST /v1/chat` live trả đúng thứ tự sự kiện của `sse.ai.txt`; test với LLM giả; HMAC giữ nguyên |
| A7 | Đo nhanh | Lệnh `cli smokeChat`: chạy 10 câu `smokeQueries.txt` + 3 câu nối tiếp qua đồ thị live, in ý định, nguồn, độ trễ từng node; đo RAM bge-m3 + reranker khi không có Ollama | Minh chứng `docs/evidence/…-laptop-pipelineLive.md`; số ghi vào mục 8 |

### Đợt B — Express `/chatAi` (nhánh `feat/chatAiExpress` từ `upstream/dev`, worktree riêng)

| # | Việc | Ra | Xong khi |
|---|---|---|---|
| B1 | Migration Supabase | `backend/scripts/migrations/0NN_chatAi.sql`: `chat_conversations`, `chat_ai_messages` (nguồn, `mode`, `incomplete`), cột đồng ý chatbot trong `profiles`; RLS / index `user_id, updated_at` | Chạy lại được; **chỉ chạy trên LAB / local**, production do người dùng chạy |
| B2 | Route + service | `chatAi.routes/controller/service/model` theo CLAUDE.md: `status`, `messages` (SSE), `conversations` (list / get / delete), `consent`; zod; `requireConsent`; lọc `user_id`, không thấy → 404 | Contract test service (mock model) đủ đúng / sai / không thấy |
| B3 | Gọi laptop | `services/chatbotClient.service.js`: ký HMAC như `contracts/chat`, gửi 6 lượt + hồ sơ rút gọn, chuyển SSE, cache `/health` 60 s, hết 30 s chưa có sự kiện → chế độ cơ bản (`chat.service` regex), `mode=basic` | Test với server SSE giả: online / offline / hàng đợi đầy / chậm |
| B4 | Route nội bộ | `/internal/scholarships/changes` (khóa riêng) thay script export | `cli syncDb` đọc được qua route (laptop không giữ khóa Supabase) |

### Đợt C — FE `/chat` (cùng nhánh Đợt B)

| # | Việc | Xong khi |
|---|---|---|
| C1 | Trang `/chat` mới gộp trang cũ: danh sách hội thoại, khung chat SSE, hiện bước, thẻ nguồn `[n]`, nhãn "chế độ cơ bản", ô đồng ý (không tích sẵn) | Đủ 4 trạng thái, 360–1280 px, lint + build xanh |
| C2 | Nút "Hỏi về học bổng này" trên trang chi tiết → hội thoại mới gắn `scholarshipId` | Mở đúng hội thoại, câu đầu lọc theo học bổng |

### Đợt D — nối thật (cần người dùng)

| # | Việc | Xong khi |
|---|---|---|
| D1 | ngrok domain tĩnh → `127.0.0.1:<cổng chatbot>`; Express preview trỏ tới | `/chatAi/status` online từ preview |
| D2 | Thử SSE qua **Vercel preview** (không đụng production): 10 sự kiện cách 1 s và một lượt chat thật | Sự kiện tới FE không bị gom; ghi minh chứng |
| D3 | Che PII + Langfuse (sessionId đã băm) · service Grafana trong `docker-compose.yml` đọc `turn_metrics` (127.0.0.1, `mem_limit` ~200m) | Trace không có `user_id`; dashboard độ trễ / token / tool chạy local |

## 2. Thứ tự giao cho agent

1. **Đợt A:** A1 → A2 → A3 → A4 → A5 → A6 → A7 (một agent, tuần tự vì cùng file `factory`, `graph`).
2. **Đợt B + C:** sau A6 (hợp đồng đã chạy live); worktree riêng, không đụng `~/SchoolarsGo`.
3. **Đợt D:** khi người dùng có các khóa bên dưới.

Sau mỗi việc: ruff + pytest (backend: lint + `test:contract`; FE: lint + build), commit tiếng Việt, push `origin`. Không merge `dev` / `main`, không mở PR, không deploy, không chạy migration production.

## 3. Việc cần người dùng

| Việc | Khi nào |
|---|---|
| Tạo khóa Groq, tự điền `LLM_API_KEY` (+ `LLM_BASE_URL`, `LLM_MODEL`) vào `chatbot/.env` | Trước A7 nếu muốn đo sinh ở Groq |
| Tài khoản ngrok: authtoken + domain tĩnh | D1 |
| Chạy migration B1 trên Supabase production | Sau khi duyệt Đợt B |
| Biến môi trường Express preview (Railway) + FE preview (Vercel): `CHATBOT_URL`, `CHATBOT_KEY` | D1–D2 |
| (Tùy chọn) khóa Langfuse | D3 |

## 4. Không làm ở Phần 2

Eval + ablation, giám khảo Groq (Phần 3); `programs` (Phần 4); LoRA (Phần 5); "gợi ý học bổng cho tôi" nối `/recommend` (feature riêng, chỉ trả link).
