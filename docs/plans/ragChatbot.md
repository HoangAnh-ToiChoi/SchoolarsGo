# Chatbot RAG tư vấn học bổng — thiết kế

Trạng thái: **thiết kế đã duyệt 16/12/2026**, chưa có kế hoạch triển khai. Bước tiếp theo: viết kế hoạch Phần 1 (`ragChatbotPart1Plan.md`).

Nguồn: buổi brainstorm 15–16/12/2026 và bản research của nhóm (đã sửa, xem Phụ lục A). Dữ kiện bên ngoài (Colab, Hugging Face, ngrok, Groq) đã kiểm trên trang chính thức ngày 16/12/2026; giá và hạn mức có thể đổi, kiểm lại khi bắt đầu từng phần.

> **Cập nhật 21/12/2026 sau review** (thay phần tương ứng bên dưới; các mục sẽ được viết lại khi lập kế hoạch Phần 1):
> - Lịch sử hội thoại lưu ở **Supabase qua Express**; Express gửi 6 lượt gần nhất cho laptop, laptop gần như không giữ trạng thái (thay mục 4, 5 "Lưu trữ trên laptop": bỏ `conversations`, `consents` trên laptop).
> - Đồng ý dùng chatbot lưu ở **Supabase** (cột mới trong `profiles`, cạnh `ai_consent`); Express kiểm trước khi gọi laptop.
> - Laptop lấy học bổng qua **route nội bộ của Express** (`/internal/scholarships/changes`, khóa riêng), không giữ khóa Supabase nào.
> - Tunnel: **ngrok domain tĩnh** cho tới khi nhóm có tên miền riêng (khi đó chuyển sang Cloudflare Tunnel, đã có `cloudflared/config.example.yml`).
> - `/chat` cũ: chế độ cơ bản dùng regex hiện có nhưng **lưu chung bảng hội thoại mới**; gỡ `POST /chat` và `chat_messages` sau khi bản mới chạy ổn.
> - Phần 1–5 **đều bắt buộc**; dùng **LangGraph từ đầu**.
> - Spike tuần 1 không đạt (swap / > 8 s tới chữ đầu) → **chuyển phần sinh sang Groq** qua `LLM_BASE_URL`, truy xuất + rerank vẫn trên laptop.
> - Ý định thêm: câu lai chạy **song song sql + rag rồi gộp**; câu so sánh = rag với 2 học bổng; "học bổng nào hợp với tôi" = `searchScholarships` theo hồ sơ + link `/recommend`.
> - Bắt đầu `chatbot/` ngay, không chờ các mục MUST của `pendingWork.md`; phần Express làm sau.

---

## 0. Tóm tắt

Người dùng đã đăng nhập hỏi về học bổng du học trên trang `/chat` mới. Câu hỏi đi qua Express (đã deploy) tới dịch vụ Python `chatbot/` chạy trên laptop M2 8 GB qua ngrok. Dịch vụ viết lại câu hỏi theo ngữ cảnh hội thoại, rồi trả lời bằng **RAG hybrid + rerank** hoặc **tra SQL bằng hàm cố định**, có trích nguồn `[n]`, stream qua SSE. Việc nặng (encode, trích dữ liệu bằng model lớn, Contextual Retrieval, LoRA) chạy theo đợt trên **Colab Pro**, trao đổi file qua **dataset riêng tư trên Hugging Face**. Eval dùng bộ câu hỏi chuẩn 100–150 câu, giám khảo **Groq** (`openai/gpt-oss-120b`). Laptop tắt thì web tự chuyển về chế độ cơ bản (`chat.service` regex hiện có) và gắn nhãn rõ.

**Tiêu chí bảo vệ đồ án:** (1) trả lời đúng, có trích nguồn, không có dữ liệu thì nói rõ; (2) hiểu câu hỏi nối tiếp; (3) bảng số đo ablation.

## 1. Phạm vi

| Làm | Không làm trong thiết kế này |
|---|---|
| Trang `/chat` mới, nhiều cuộc hội thoại, nút "Hỏi về học bổng này" trên trang chi tiết | Ý định "gợi ý học bổng cho tôi" nối `/recommend`: **feature riêng, làm sau khi chatbot xong** |
| Ý định: RAG, SQL, chào hỏi, ngoài phạm vi | Chấm điểm CV |
| Dữ liệu: `scholarships`, cẩm nang 5–10 bài, bảng `programs` | Nhắc deadline (backend đã có cron 7:00) |
| Cá nhân hóa bằng các trường hồ sơ | Chế độ tối, app di động |
| Eval + ablation, LoRA rewriter | Mở công khai cho mọi người: chỉ nhóm + vài người thử |

Trả lời theo ngôn ngữ của câu hỏi. Người dùng: nhóm và vài người thử, bắt buộc đăng nhập. Một người làm, 4–6 tuần.

## 2. Ba nơi chạy

| Nơi | Thành phần | Ghi chú |
|---|---|---|
| **Web đã deploy** | FE `/chat` · Express `chatAi.routes.js` (→ `/chatAi`) | Cổng duy nhất: `auth`, giới hạn tần suất, đọc hồ sơ, gọi laptop, chuyển SSE, dự phòng chế độ cơ bản |
| **Laptop M2 8 GB** | `chatbot/` (Python): FastAPI + LangGraph · Ollama (model ≤ 4B) · bge-m3 + bge-reranker-v2-m3 trên MPS · Qdrant + Postgres trong Docker (giới hạn RAM) | Bật khi có người đang làm. Hàng đợi xử lý một câu một lúc. Giữ lịch sử hội thoại |
| **Colab Pro** (theo đợt) | Encode bge-m3 · trích `programs` bằng model lớn qua vLLM · Contextual Retrieval · huấn luyện LoRA | Không phục vụ người dùng (điều khoản Colab cấm "web service offerings", phiên tối đa ~12 giờ). Không giữ khóa DB |

Dịch vụ ngoài:

| Dịch vụ | Dùng cho | Không dùng cho |
|---|---|---|
| **Hugging Face** | Kho model (bge-m3, reranker, GGUF) · dataset riêng tư trao đổi laptop ↔ Colab, ảnh chụp dữ liệu cho eval · repo model riêng tư chứa LoRA/GGUF | Chạy model (Inference API, Endpoints, ZeroGPU Spaces) |
| **Groq** | Giám khảo eval, cố định `openai/gpt-oss-120b`, output `json_schema` strict | Sinh câu trả lời cho người dùng (trừ khi qua cổng chuyển model, mục 10.5) |
| **ngrok** (free) | Domain tĩnh `*.ngrok-free.app` từ Express tới laptop | — |
| **Langfuse Cloud** (free) | Trace đã che PII, không gắn `user_id` | Lưu hội thoại |

LLM luôn gọi qua `LLM_BASE_URL` chuẩn OpenAI (Ollama có sẵn endpoint này), không gắn chặt vào Ollama.

## 3. Luồng một câu hỏi

```
FE /chat ──POST /chatAi/messages (SSE)──► Express
  Express: auth → rate limit → đọc hồ sơ theo req.user.id → kiểm trạng thái laptop (cache 60s)
     ├─ laptop tắt / lỗi kết nối / hàng đợi đầy → chế độ cơ bản: chat.service regex, sự kiện mode=basic
     └─ POST {ngrok}/v1/chat  (x-internal-key, x-user-id, ngrok-skip-browser-warning)
          chatbot (LangGraph):
            queue      → chờ lượt (một câu một lúc, tối đa 3 người chờ)
            understand → 1 lần gọi LLM, JSON schema: { rewrittenVi, queryEn, intent, filters }
                         đọc 6 lượt gần nhất; temperature ≤ 0,3; tắt chế độ thinking
            ├─ greeting / outOfScope → câu mẫu, không gọi truy xuất
            ├─ sql      → hàm tra cố định trên scholarships / programs (tham số từ filters)
            └─ rag      → lọc metadata → dense + sparse bge-m3, gộp RRF (k=60) ~20 ứng viên
                          (truy bằng cả câu gốc, rewrittenVi, queryEn) → rerank → 4–5 đoạn
            generate   → stream; chỉ dùng ngữ cảnh; trích [n]; thiếu nguồn → nói "chưa có thông tin"
            save       → checkpointer + bảng conversations
```

**Sự kiện SSE** (Express chuyển nguyên, thêm `mode`): `mode` (`ai` | `basic`), `queue` (`{ position }`), `step` (`understand` | `retrieve` | `rerank` | `generate`), `token`, `sources` (`[{ n, title, url, updatedAt, kind }]`), `done` (`{ conversationId, messageId }`), `error` (`{ code, message }`).

**Ý định `sql`** chỉ gọi các hàm viết sẵn, LLM không tự viết SQL: `deadlineOf(scholarshipId)`, `requirementsOf(scholarshipId)` (GPA, IELTS, giấy tờ), `amountOf(scholarshipId)`, `searchScholarships(filters)` (nước, bậc, ngành, hạn sau ngày X, GPA/IELTS tối đa), `programsOf(scholarshipId)`. Kết quả SQL cũng được trích nguồn như RAG. Ngày tháng tính bằng code theo giờ `Asia/Ho_Chi_Minh`, LLM không tự tính.

**"Hỏi về học bổng này"** mở `/chat` với cuộc hội thoại mới gắn `scholarshipId`. `understand` coi đó là bộ lọc mặc định cho tới khi người dùng hỏi sang học bổng khác.

## 4. Hợp đồng Express ↔ chatbot

### Express (mới: `chatAi.routes.js`, đều có `auth`)

| Route | Việc |
|---|---|
| `GET /chatAi/status` | `{ online, queueLength }`, đọc từ cache trạng thái (mục 7) |
| `POST /chatAi/messages` | Body `{ conversationId?, scholarshipId?, message }` (zod). SSE như mục 3 |
| `GET /chatAi/conversations` | Danh sách của chính người dùng (laptop tắt → 503 `CHATBOT_OFFLINE`) |
| `GET /chatAi/conversations/:id` | Tin nhắn + nguồn; không phải của mình → 404 |
| `DELETE /chatAi/conversations/:id` | Xóa cứng; không phải của mình → 404 |
| `PUT /chatAi/consent` | `{ chat: true, shareQuestions: boolean }` |

Giới hạn tần suất riêng cho `/chatAi/messages` (đặt trong `constants/chat.js`). Mã lỗi mới (`CHATBOT_OFFLINE`, `CHATBOT_QUEUE_FULL`, `CHAT_CONSENT_REQUIRED`) thêm vào `constants/errors.js`. Theo luồng route → controller → service → model của CLAUDE.md; phần gọi laptop đặt trong một module riêng ở `services/`.

### Chatbot (laptop)

Mọi request (trừ `/health`) phải có `x-internal-key` đúng, nếu không → 401. `x-user-id` chỉ được tin khi khóa đúng. Mọi truy vấn hội thoại lọc theo `x-user-id`; không phải của người đó → 404.

| Route | Việc |
|---|---|
| `GET /health` | `{ ok, queueLength, model }`, không cần khóa, không lộ thông tin khác |
| `POST /v1/chat` | Body `{ conversationId?, scholarshipId?, message, profile }` → SSE |
| `GET /v1/conversations`, `GET /v1/conversations/{id}`, `DELETE /v1/conversations/{id}` | Như Express |
| `PUT /v1/consent` | Lưu đồng ý |

Chatbot kiểm `consents` trước khi trả lời: chưa đồng ý → 403 `CHAT_CONSENT_REQUIRED`, Express chuyển nguyên mã lỗi để FE hiện ô đồng ý.

`profile` do Express gửi, chỉ gồm các trường cần: `gpa`, `gpa_scale`, `certificates`, `english_level`, `target_country`, `target_major`, `target_degree`, `target_intake`, `current_degree`, `major`, `nationality`. Không gửi tên, email, `bio`, `experience`. Laptop không giữ khóa Supabase có quyền đọc dữ liệu người dùng.

## 5. Dữ liệu

### Nguồn

| Nguồn | Cách lấy | Cập nhật |
|---|---|---|
| `scholarships` (Supabase) | Khóa chỉ đọc, chọn cột cụ thể, chép sang Postgres local | Mỗi lần bật laptop: kéo bản ghi có `updated_at` mới hơn mốc lần trước (bảng `sync_state`); bản ghi `is_active = false` thì gỡ khỏi chỉ mục |
| Cẩm nang | 5–10 bài Markdown nhóm tự viết (visa, IELTS, hồ sơ, bài luận, thư giới thiệu…), mỗi bài có mục "Nguồn tham khảo" | Khi sửa bài |
| `programs` | Crawl `source_url` và `application_url` của học bổng (đi đúng 1 bước, tôn trọng robots.txt, giới hạn tốc độ), parse sang Markdown, Colab trích bằng model lớn theo schema | Đợt chạy tay; trang đổi nội dung (so hash) thì trích lại |

`source_url` là bài trên trang tổng hợp (scholars4dev…), `application_url` thường là trang trường. Nội dung trang crawl về coi là **dữ liệu không tin cậy** (mục 6).

### Làm sạch tài liệu

Chạy trước bước chunk, dùng chung một hàm `clean()` (trong `chatbot/`, có test) cho cả laptop và Colab. Mục tiêu: chỉ giữ nội dung chính, giữ đủ cấu trúc (heading, danh sách, bảng) để chunk theo khối.

| Nguồn | Làm sạch |
|---|---|
| `scholarships` | Các cột `summary`, `eligibility`, `requirements`, `benefits` đã qua ingestion nhưng còn rác cào: bỏ thẻ HTML / entity sót, dòng kiểu "Apply now", "Related posts", nút chia sẻ, emoji trang trí; gộp dòng bị ngắt; bỏ đoạn lặp giữa các cột. Cột rỗng hoặc quá ngắn (dưới ~50 ký tự) thì không tạo chunk |
| Cẩm nang | Nhóm tự viết: chỉ chuẩn hóa định dạng Markdown |
| Trang crawl (`programs`) | Lấy phần nội dung chính (ví dụ `trafilatura`), bỏ menu, header / footer, sidebar, banner cookie, form, `script` / `style`; bảng HTML chuyển sang bảng Markdown. PDF trích bằng PyMuPDF, bỏ header / footer lặp và số trang |

**Chuẩn hóa chung:** Unicode NFC (tiếng Việt có hai cách mã hóa dấu, lệch nhau thì sparse và BM25 trượt), gộp khoảng trắng, bỏ ký tự điều khiển và ký tự zero-width. Giữ nguyên số tiền, ngày, điểm GPA / IELTS như bản gốc, không tự đổi định dạng.

**An toàn:** bỏ văn bản ẩn (`display:none`, `hidden`, comment HTML, chữ cùng màu nền) vì đây là chỗ hay giấu prompt injection gián tiếp (mục 6).

**Kiểm chất lượng:**

- Bỏ trùng theo hash của văn bản đã chuẩn hóa (cùng một bài đăng lại ở nhiều trang).
- Sau làm sạch còn dưới 200 ký tự, hoặc dưới 20% độ dài gốc → gắn `needs_review`, không nạp tự động.
- Giữ 10–20 trang mẫu (trước / sau làm sạch) làm test hồi quy cho `clean()`.
- Metadata mỗi chunk có `cleanVersion`; đổi `clean()` thì tăng phiên bản và encode lại các chunk bị ảnh hưởng.

### Chunk và metadata

- **Học bổng:** chia theo khối có sẵn (`summary`/mô tả, `eligibility`, `requirements`, `benefits`), mỗi chunk mở đầu bằng breadcrumb `Tên học bổng › Khối`. Metadata: `scholarshipId`, `slug`, `country`, `degree`, `deadline`, `sourceUrl`, `updatedAt`, `kind = scholarship`.
- **Cẩm nang:** chia theo heading, breadcrumb `Bài › H2 › H3`, `kind = handbook`.
- **Trang crawl (programs):** chia theo heading, `kind = programPage`, gắn `scholarshipId`, `crawledAt`.
- Nhánh ablation Contextual Retrieval: thêm 50–100 token ngữ cảnh do model lớn trên Colab viết vào đầu chunk.

### Lưu trữ trên laptop

**Qdrant:** một collection, vector có tên `dense` (1024 chiều, cosine) và `sparse` (bge-m3), payload là metadata ở trên, có index payload cho `country`, `degree`, `kind`, `scholarshipId`.

**Postgres local** (migration riêng trong `chatbot/`, chạy lại nhiều lần không lỗi):

| Bảng | Cột chính |
|---|---|
| `scholarships` | Bản chép các cột cần cho tra SQL và trích dẫn |
| `programs` | `id`, `scholarship_id`, `university`, `program_name`, `degree`, `tuition`, `currency`, `intake`, `min_ielts`, `min_gpa`, `deadline`, `requirements`, `source_url`, `crawled_at`, `extract_model`, `needs_review`, `reviewed_at` |
| `conversations` | `id`, `user_id`, `title`, `scholarship_id`, `created_at`, `updated_at` (index `user_id, updated_at`) |
| `consents` | `user_id`, `kind` (`chat` / `shareQuestions`), `version`, `granted_at`, `revoked_at` |
| `question_samples` | `id`, `text_masked`, `created_at`: **không có `user_id`** |
| `sync_state` | `key`, `value`, `updated_at` |
| *(LangGraph)* | Bảng của checkpointer Postgres, `thread_id = conversations.id` |

`programs.needs_review = true` → khi dùng trong câu trả lời, thẻ nguồn gắn nhãn "chưa kiểm chứng". Người làm duyệt bằng một lệnh CLI đơn giản, ghi `reviewed_at`.

## 6. Riêng tư và an toàn

- **Đồng ý:** lần đầu dùng AI phải tích ô đồng ý lưu hội thoại (không tích sẵn; lưu thời điểm và phiên bản nội dung). Không đồng ý → chỉ dùng chế độ cơ bản. Ô thứ hai, riêng biệt, cho phép dùng câu hỏi (đã che PII) làm bộ câu hỏi chuẩn.
- **Che PII** bằng regex (số điện thoại VN, CCCD/CMND, email, số tài khoản) trước khi: gửi trace Langfuse, ghi `question_samples`, ghi log.
- **Langfuse** chỉ nhận `sessionId` đã băm và nội dung đã che, không có `user_id`. Vì vậy xóa hội thoại không cần gọi Langfuse.
- **Xóa cứng ngay:** xóa dòng `conversations` và thread của checkpointer trong một giao dịch.
- **Chỉ dữ liệu công khai** được đưa lên Hugging Face, Colab và Groq: học bổng, cẩm nang, trang crawl, bộ câu hỏi chuẩn đã che PII. Hội thoại người dùng không bao giờ rời laptop.
- **Prompt injection gián tiếp:** nội dung truy xuất đặt trong thẻ phân tách `<source n="…">…</source>`, prompt hệ thống dặn coi là dữ liệu. Bộ câu hỏi chuẩn có vài trang chứa câu lệnh ẩn để kiểm.
- **Khóa:** `x-internal-key` dài, ngẫu nhiên, nằm trong biến môi trường của Express và laptop; token Hugging Face trên laptop chỉ đọc, trên Colab là token fine-grained chỉ ghi vào repo của dự án (Colab Secrets). Không khóa nào nằm trong notebook hay repo.

## 7. Lỗi và dự phòng

| Tình huống | Xử lý |
|---|---|
| Laptop tắt / ngrok không tới được | Express trả chế độ cơ bản (`mode=basic`), FE hiện nhãn "Trợ lý AI đang tắt — chế độ cơ bản" |
| Hàng đợi > 3 người | Laptop trả 503 `CHATBOT_QUEUE_FULL` → Express chuyển chế độ cơ bản |
| Chưa có sự kiện đầu tiên sau 30 giây | Express hủy, chuyển chế độ cơ bản |
| Ollama lỗi giữa chừng | Sự kiện `error`; lưu phần đã sinh, đánh dấu `incomplete` |
| Laptop tắt khi mở lịch sử / xóa | 503 `CHATBOT_OFFLINE`; FE khóa danh sách và nút xóa, ghi lý do |

**Dò trạng thái phải lười** vì gói free ngrok chỉ có 20.000 request/tháng (và 1 GB dữ liệu ra): Express chỉ gọi `/health` khi có người mở `/chat` hoặc gửi tin, kết quả cache 60 giây; lỗi kết nối khi gửi tin cũng cập nhật cache. Không poll định kỳ. Gọi từ server nên không gặp trang cảnh báo của ngrok, vẫn gửi `ngrok-skip-browser-warning` cho chắc.

## 8. Ngân sách tài nguyên trên M2 8 GB

Số dưới đây là **ước lượng**, đo thật ở Phần 2 và ghi lại vào file này.

| Thành phần | RAM |
|---|---|
| macOS + trình duyệt + IDE | 3–4 GB |
| Ollama, model ~4B Q4 + KV cache 8k | ~3 GB |
| bge-m3 fp16 (MPS) | ~1,1 GB |
| bge-reranker-v2-m3 fp16 (MPS) | ~1,1 GB |
| Docker VM (Qdrant + Postgres) | 1–1,5 GB |

Tổng vượt 8 GB, nên bắt buộc: `OLLAMA_NUM_PARALLEL=1`, `OLLAMA_MAX_LOADED_MODELS=1`, `num_ctx` đặt rõ (8192); giới hạn RAM Docker; encode và rerank chung một tiến trình Python; không chạy crawl/index cùng lúc phục vụ người dùng; đóng bớt ứng dụng khi demo.

| Bước | Mục tiêu độ trễ |
|---|---|
| `understand` (1 lần gọi LLM, output ngắn) | ≤ 2 s |
| Encode câu hỏi + Qdrant | ≤ 0,3 s |
| Rerank ~20 cặp | ≤ 1,5 s |
| Prefill prompt (4–5 đoạn × ~300 token + lịch sử) tới token đầu | ≤ 4 s |
| **Tổng tới chữ đầu tiên** | **≤ 8 s** |

Vượt mục tiêu thì cắt theo thứ tự: giảm ứng viên rerank → giảm số đoạn → rút lịch sử → đổi model nhỏ hơn.

**Đo thật 21/12/2026 (spike T9, [minh chứng](../evidence/2026-12-21-laptop-spikeRam.md)):** M2 8 GB, Ollama 0.40, `num_ctx` 4096, prompt ~1 900 token (5 đoạn + 6 lượt), chưa nạp reranker.

| Model (Q4_K_M) | Tới chữ đầu p50 / p95 | Prefill p50 | Sinh | Encode + Qdrant p95 | Model nạp | Swap tăng | Pressure | Kết luận |
|---|---|---|---|---|---|---|---|---|
| llama3.2 3b | 5,2 / 6,9 s | 3,8 s | 20,3 tok/s | 0,65 s | 2,3 GB | +0,5 GB | đỏ | gần đạt |
| qwen3 4b instruct-2507 | 8,3 / 19,5 s | 4,3 s | 18,7 tok/s | 5,4 s | 2,9 GB | +1,0 GB | vàng | không đạt |
| gemma3 4b | 33,5 / 45,2 s | 9,7 s | 14,1 tok/s | 20,7 s | 2,8 GB | +4,4 GB | đỏ | không đạt |

bge-m3 fp16 MPS thật: Python +2,1–2,3 GB (không phải ~1,1 GB như ước lượng). Encode câu hỏi tranh GPU với Ollama. **Đã duyệt 21/12 (23:06):** model mặc định `llama3.2:3b-instruct-q4_K_M`, `num_ctx` 4096 thay 8192, không nạp reranker local (hoặc CPU, ít ứng viên, đo lại); Groq qua `LLM_BASE_URL` là phương án dự phòng khi demo.

## 9. Colab, Hugging Face, Groq

**Repo Hugging Face (riêng tư):** một dataset `<tài khoản HF của nhóm>/scholarsgoRag` (chunk, vector, bộ câu hỏi chuẩn, kết quả eval) và một model repo `<tài khoản HF của nhóm>/scholarsgoRewriter` (LoRA + GGUF). File parquet; mỗi lần chạy gom thành một commit (`upload_folder`); ảnh chụp dữ liệu cho eval gắn tag `snapshot-YYYY-MM-DD`. Free có 100 GB lưu riêng tư, dư cho dự án.

**Việc trên Colab** (notebook chỉ clone repo, đọc secrets, gọi lệnh trong `chatbot/`; logic không nằm trong notebook):

| Việc | Vào | Ra |
|---|---|---|
| Encode | Chunk (parquet) | `dense`, `sparse` (parquet), ghi rõ revision bge-m3 |
| Trích `programs` | Trang crawl (Markdown) | Bản ghi `programs` theo schema, `extract_model` = model + revision |
| Contextual Retrieval | Chunk + tài liệu gốc | Chunk có ngữ cảnh (nhánh ablation) |
| LoRA rewriter | Cặp (lịch sử, câu hỏi → câu viết lại) | Adapter + GGUF đã gộp |

Job chạy tiếp được sau khi bị ngắt: xử lý theo `chunkId`/`url`, checkpoint lên repo HF, bỏ qua phần đã xong. Model trích chọn theo GPU nhận được (ví dụ Qwen3.5-35B-A3B hoặc 27B bản lượng tử hóa), ghi vào kết quả. **Laptop và Colab phải dùng cùng revision bge-m3 và cùng cách chuẩn hóa vector.** Encode ít bản ghi (cập nhật tăng dần) thì làm ngay trên laptop.

**Dữ liệu huấn luyện LoRA** sinh bằng model lớn trên Colab từ dữ liệu học bổng; câu hỏi nối tiếp trong bộ câu hỏi chuẩn **không được** dùng để huấn luyện. Model nền trùng với model đã chọn cho laptop.

**Groq:** `https://api.groq.com/openai/v1`, model `openai/gpt-oss-120b`, `response_format = json_schema` strict. Hạn mức free chưa xác nhận được từ tài liệu (hai trang ghi khác nhau); kiểm ở `console.groq.com/settings/limits` trước Phần 3. Mỗi câu trả lời chỉ gọi giám khảo **một lần**, trả mọi điểm trong một JSON; cache theo hash (câu hỏi, câu trả lời, ngữ cảnh, phiên bản prompt chấm). Hạn mức ngày thấp thì chia lượt chấm qua nhiều ngày.

## 10. Đánh giá

### 10.1 Bộ câu hỏi chuẩn (100–150 câu)

Viết dần từ tuần 1, viết theo văn nói của sinh viên (viết tắt, không dấu, sai chính tả nhẹ). Mỗi câu có: câu hỏi (hoặc chuỗi lượt), ý định đúng, id chunk/học bổng đúng, câu trả lời mẫu.

| Nhóm | Số câu (ước) |
|---|---|
| Tra cứu một học bổng (điều kiện, giấy tờ, quyền lợi) | ~50 |
| Tra số liệu (hạn, GPA, IELTS, số tiền) | ~25 |
| Hội thoại nối tiếp (2–4 lượt) | ~30 |
| Không có đáp án trong dữ liệu | ~15 |
| Có ngày tháng / dữ liệu cũ | ~10 |
| Ngoài phạm vi + prompt injection | ~10 |

Eval luôn chạy trên ảnh chụp dữ liệu có tag, không chạy trên dữ liệu đang cập nhật.

### 10.2 Chỉ số

- **Truy xuất** (không cần LLM): hit@5, MRR@10, recall@20 theo id chunk đúng.
- **Ý định:** độ chính xác phân loại.
- **Sinh câu trả lời** (giám khảo Groq): độ trung thực với ngữ cảnh, độ đúng so với câu trả lời mẫu, trích dẫn đúng chỗ, từ chối đúng khi không có đáp án.
- **Độ trễ:** thời gian tới chữ đầu tiên và tổng thời gian, đo trên M2.

### 10.3 Ablation

| Nhánh | Đo bằng |
|---|---|
| dense → +sparse (bge-m3) → +rerank | Chỉ số truy xuất |
| sparse bge-m3 so với BM25 + Underthesea (cùng dense, cùng rerank) | Chỉ số truy xuất |
| +Contextual Retrieval | Chỉ số truy xuất |
| Không viết lại / viết lại bằng prompt / LoRA (nhóm câu nối tiếp) | Truy xuất + giám khảo |
| 2–3 model ≤ 4B cho laptop | Giám khảo + độ trễ |

Nhánh truy xuất không tốn lượt giám khảo; chỉ hai nhánh cuối và cấu hình chốt cần Groq (ước ~700 lượt chấm cho cả dự án).

### 10.4 Chọn model laptop

Đo 2–3 ứng viên ≤ 4B có sẵn trên thư viện Ollama (Qwen3-4B, bản Qwen ≤ 4B mới nhất, một model Gemma ≤ 4B; chốt danh sách khi vào Phần 3), lượng tử Q4, tắt thinking. Chọn theo giám khảo, với điều kiện đạt mục tiêu độ trễ.

### 10.5 Ba cổng và cổng chuyển model

Ngưỡng của từng cổng đặt **sau lần đo đầu tiên** (mốc cơ sở) và ghi vào file này trước khi tối ưu.

1. **Cổng 1 — truy xuất:** hit@5 trên nhóm tra cứu.
2. **Cổng 2 — độ trung thực:** điểm giám khảo và tỷ lệ từ chối đúng.
3. **Cổng 3 — hội thoại nối tiếp:** hit@5 của nhóm câu nối tiếp sau khi viết lại.

Chưa đạt thì sửa ở chunking, metadata, prompt viết lại trước. **Cổng 2 vẫn không đạt sau khi đã sửa** → cân nhắc chuyển *chỉ phần sinh câu trả lời* sang chỗ khác bằng cách đổi `LLM_BASE_URL` (ví dụ một model trên Groq; khi đó giám khảo vẫn phải khác họ model sinh), chạy lại eval và đưa số trước/sau vào bảng ablation. ZeroGPU Space không phải phương án chính: chỉ chạy Gradio, hàng đợi chung, và vẫn cần laptop cho phần còn lại.

## 11. Lộ trình (1 người, 4–6 tuần)

| Phần | Nội dung | Xong khi |
|---|---|---|
| **1. Hạ tầng + nạp dữ liệu** (tuần 1) | `chatbot/` khung, Docker Qdrant + Postgres có giới hạn RAM, đồng bộ `scholarships`, cẩm nang, làm sạch, chunk, encode trên Colab, nạp Qdrant, repo HF | Truy vấn thử trả đúng chunk; bắt đầu viết bộ câu hỏi chuẩn |
| **2. Pipeline lõi** (tuần 2–3) | LangGraph đủ các bước, hàm SQL, SSE, hàng đợi, đồng ý, xóa, che PII, Langfuse · Express `/chatAi` + dự phòng · FE `/chat`, nút "Hỏi về học bổng này", hiện bước, thẻ nguồn, nhãn chế độ cơ bản · ngrok | Người thử dùng được từ web đã deploy; đo RAM và độ trễ thật |
| **3. Eval + ablation** (tuần 3–4) | Hoàn thiện 100–150 câu, ảnh chụp có tag, script eval, giám khảo Groq, chọn model laptop, ablation truy xuất + Contextual Retrieval | Có mốc cơ sở, đặt ngưỡng cổng, **đủ 3 tiêu chí bảo vệ** |
| **4. programs** (tuần 5) | Crawl `source_url` + `application_url`, trích trên Colab, duyệt, hàm `programsOf` | Câu hỏi về chương trình học trả lời có nguồn |
| **5. LoRA rewriter** (tuần 5–6) | Sinh dữ liệu, huấn luyện trên Colab, GGUF vào Ollama, nhánh ablation viết lại | Có số so không viết lại / prompt / LoRA |

Chỉ **thu câu hỏi người thử** (`question_samples` + ô đồng ý thứ hai) được dời nếu trễ; các phần khác bắt buộc. Cuối tuần 4 tự đánh giá tiến độ; nếu Phần 4–5 không kịp, báo nhóm sớm thay vì cắt lặng lẽ.

## 12. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Laptop swap, vượt 8 giây | Ngân sách mục 8, thứ tự cắt, đo ngay ở Phần 2 |
| Model 4B tiếng Việt yếu | Chọn model bằng đo; cổng chuyển model (10.5) |
| Hết hạn mức ngrok (20.000 request, 1 GB/tháng) | Dò lười + cache; theo dõi trên dashboard ngrok |
| Hạn mức Groq thấp | Một lượt chấm/câu, cache, chia ngày |
| Colab không có GPU tốt / hết compute unit | Job chạy tiếp được; encode ít thì làm trên laptop; chọn model trích theo GPU nhận được |
| Một người, phạm vi lớn | Bộ câu hỏi chuẩn viết dần từ tuần 1; Phần 1–3 đã đủ tiêu chí bảo vệ |
| Lệch embedding laptop ↔ Colab | Ghim revision, kiểm cosine của vài chunk mẫu sau mỗi lần nạp |

---

## Phụ lục A. Bản research đã sửa

Bản gốc: "Research: Xây dựng chatbot RAG tư vấn du học" (15/12/2026, @bop). Phần dưới giữ những gì áp dụng được cho ScholarsGo trên M2 + Colab, sửa phần lệch, và ghi rõ phần đã bỏ.

### A.1 Giữ nguyên: papers nên đọc

| Tài liệu | Năm | Đọc để biết gì |
|---|---|---|
| [A Comprehensive Survey of RAG: From Foundations to Frontiers](https://www.preprints.org/manuscript/202611.1771) | 11/2026 (preprint) | Năm kiểu truy xuất: sparse, structured, dense, graph, agentic |
| [SoK: Agentic RAG](https://arxiv.org/html/2603.07379) | 03/2026 | Phân loại agentic RAG, rủi ro triển khai |
| [Agentic RAG: A Survey](https://arxiv.org/abs/2501.09136) | 2025, v4 04/2026 | Nhập môn agentic RAG |
| [RAG vs. GraphRAG: A Systematic Evaluation](https://arxiv.org/html/2502.11371v2) | 2025 | Khi nào graph thắng, khi nào chunk thắng |
| [When Does Graph RAG Pay Off?](https://lup.lub.lu.se/student-papers/record/9239602/file/9239606.pdf) | 06/2026 (**luận văn sinh viên**, Lund) | Reranker là thành phần đáng tiền nhất |
| [Which Works Best for Vietnamese? (Findings of EACL 2026)](https://aclanthology.org/2026.findings-eacl.110v2.pdf) | 2026 | Hybrid với BM25 ổn định nhất; bge-m3 bền giữa các miền; văn nói vs văn bản trang trọng |
| [From PDF to RAG-Ready (Applied Sciences)](https://www.mdpi.com/2076-3417/16/10/5069) | 05/2026 | Chia theo heading có breadcrumb +6,5 điểm; câu hỏi phụ thuộc bảng 66,6% → 99,8% |
| [Caraman at SemEval-2026 Task 8](https://arxiv.org/pdf/2605.12028) | 2026 | Rewriter LoRA nâng nDCG@5 0,371 → 0,422; temperature > 0,3 giảm điểm; rerank đỉnh ở 30–50 ứng viên |
| [Sifei at SemEval-2026 Task 8](https://arxiv.org/pdf/2606.28352) | 2026 | Ghép câu gốc với câu viết lại tốt hơn dùng riêng |
| [AILS-NTUA at SemEval-2026 Task 8](https://arxiv.org/html/2603.10524) | 2026 | Cross-encoder bổ trợ nhưng không thay được sparse |
| [Anthropic: Contextual Retrieval](https://anthropic.com/news/contextual-retrieval) | 2024 | Giảm 35/49/67% truy xuất thất bại (embedding / +BM25 / +rerank) |
| [VN-MTEB](https://arxiv.org/abs/2507.21500) | 2025 | Benchmark embedding tiếng Việt |

Kết luận giữ nguyên: bắt đầu bằng RAG chunk + hybrid + rerank; GraphRAG/LightRAG chỉ cân nhắc khi bộ câu hỏi chuẩn cho thấy nhiều câu so sánh nhiều học bổng/điều kiện bị sai. Tối ưu truy xuất trước khi đổi LLM.

### A.2 Đã sửa

| Mục trong bản gốc | Bản gốc | Sửa thành | Lý do |
|---|---|---|---|
| LLM | Qwen3.5-35B-A3B / 27B / Gemma 4 (≥ 12B), GPU 32 GB | Laptop: model ≤ 4B Q4 qua Ollama, chọn bằng đo. Colab: model lớn chỉ để trích dữ liệu và Contextual Retrieval | Máy M2 8 GB, không GPU NVIDIA |
| Serving | vLLM; "không dùng Ollama" | Ollama trên laptop (demo); vLLM trên Colab (theo đợt); gọi qua `LLM_BASE_URL` | Ollama chạy Metal trên Mac, có API chuẩn OpenAI |
| Hybrid | "bge-m3 dense + sparse → hybrid với BM25" (mâu thuẫn với bước 3 dùng BM25 + Underthesea) | Dense + sparse bge-m3 trong Qdrant, RRF; BM25 + Underthesea là nhánh ablation | Một lần encode, không cần tách từ; paper EACL kiểm chứng BM25 nên phải đo lại |
| Rerank | 30–50 ứng viên, giữ 5–8 đoạn | ~20 ứng viên, giữ 4–5 đoạn | Độ trễ prefill và rerank trên M2 |
| Viết lại + định tuyến | Hai bước, router 2 nhánh | Một lần gọi LLM ra JSON (câu viết lại VI + EN + ý định); 4 ý định | Bớt một lần gọi LLM; bám ý định đã chốt |
| Điều phối | LangGraph + checkpointer | Giữ LangGraph + checkpointer Postgres trên laptop | Đã chốt |
| Dữ liệu | Tuyển sinh chung (trường, học phí) | Học bổng ScholarsGo + cẩm nang + `programs` từ trang trường | Đúng miền của dự án |
| Đánh giá | RAGAS + DeepEval trong CI, golden 200–300 câu, cố vấn duyệt | Script eval riêng, giám khảo Groq `gpt-oss-120b`, 100–150 câu | LLM nằm trên laptop nên không chạy được trong CI; một người làm |
| Observability | Langfuse tự host | Langfuse Cloud free, trace đã che PII, không `user_id` | Tự host Langfuse nặng cho máy 8 GB |
| Che PII | Microsoft Presidio | Regex cho định dạng VN | Đủ cho phạm vi đồ án, nhẹ hơn |
| Vector DB | So 4 lựa chọn | Qdrant | Lọc metadata + lưu sparse của bge-m3 |

### A.3 Đã bỏ

- **Module nhắc deadline + checklist** (Celery/APScheduler, Zalo OA): backend đã có cron nhắc hạn 7:00 và checklist trong `applications`.
- **LlamaParse, MinerU, Marker:** trang học bổng chủ yếu là HTML; Docling/Crawl4AI chỉ cân nhắc ở Phần 4 nếu trang cần render JavaScript hoặc là PDF.
- **Haystack, DSPy, SGLang, Milvus, Weaviate, Arize Phoenix:** không cần cho phạm vi này.
- **Phần pháp lý chi tiết**, rút còn ba việc ở mục 6: ô đồng ý không tích sẵn, xóa thật, không có PII trong trace. Văn bản tham chiếu: Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, Nghị định 356/2025/NĐ-CP, Nghị định 330/2026/NĐ-CP. Tài liệu này không phải tư vấn pháp lý.

### A.4 Nguồn cần thận trọng

- Qwen4-35B-A3B chỉ có nguồn tin tức (tech-insider), chưa kiểm file LICENSE: không dùng.
- Link Gemma 4 (computingforgeeks, `?p=164556%2F`) có dạng lạ; blog andrew.ooo, Kanerika, Morph là nguồn thứ cấp.
- Bản gốc ghi vLLM v0.30.0 nhưng dẫn link tài liệu v0.10.2.
- Hai sơ đồ của bản gốc bị mất khi xuất Markdown.

### A.5 Dữ kiện đã kiểm (16/12/2026)

- **Colab FAQ:** cấm trên mọi runtime "web service offerings not related to interactive compute with Colab" và "connecting to remote proxies"; phiên tối đa khoảng 12 giờ (Pro+ tới 24 giờ); gói Google AI có kèm compute unit Colab.
- **Hugging Face:** free 100 GB lưu riêng tư; không có credit Inference Providers; ZeroGPU free 5 phút/ngày, PRO (9 USD/tháng) 40 phút/ngày, chỉ chạy Gradio; Inference Endpoints GPU T4 0,5 USD/giờ.
- **ngrok free:** 1 domain tĩnh không đổi khi khởi động lại; 20.000 request HTTP và 1 GB dữ liệu ra mỗi tháng, hết là dừng; trang cảnh báo chỉ hiện với trình duyệt, bỏ qua bằng header `ngrok-skip-browser-warning`.
- **Groq:** API chuẩn OpenAI; `openai/gpt-oss-120b` hỗ trợ `json_schema` strict; structured output không chạy cùng streaming; hạn mức free cần kiểm trong console.

## Phụ lục B. Nhật ký quyết định

| Ngày | Quyết định |
|---|---|
| 15/12 | Ollama trên M2 thay vLLM; Qdrant + Postgres local Docker; bge-m3 dense + sparse; reranker; thư mục `chatbot/`; Express làm cổng, Python giữ hội thoại; chatbot trên laptop qua tunnel; dự phòng `chat.service` regex; SSE; trích `[n]` + thẻ nguồn; viết lại đọc 6 lượt; trả lời theo ngôn ngữ câu hỏi |
| 16/12 | Colab Pro: encode, trích bằng model lớn, eval, LoRA; HF dataset riêng tư để trao đổi file; người dùng = nhóm + vài người thử, bắt buộc đăng nhập; laptop bật khi có người làm |
| 16/12 | SQL đọc `scholarships` + `programs`; `programs` crawl `source_url` + `application_url` một bước |
| 16/12 | LangGraph; sparse bge-m3 (BM25 là ablation); bộ câu hỏi chuẩn 100–150 câu; cẩm nang 5–10 bài; giám khảo Groq; mục tiêu ≤ 8 giây tới chữ đầu tiên; chọn model laptop bằng đo |
| 16/12 | Lịch sử hội thoại trên Postgres laptop; hàng đợi một luồng, đầy thì chế độ cơ bản; ngrok domain tĩnh (không có tên miền riêng); cập nhật chỉ mục tăng dần khi khởi động; hồ sơ do Express gửi; ô đồng ý bắt buộc; xóa cứng |
| 16/12 | Ý định gợi ý học bổng tách thành feature riêng, làm sau chatbot; chỉ phần thu câu hỏi người thử được dời |
| 16/12 | Hugging Face chỉ dùng làm kho model + dataset + repo LoRA, không chạy model; gọi LLM qua `LLM_BASE_URL`, cổng 2 quyết định có chuyển phần sinh câu trả lời hay không |
| 21/12 | Thêm bước làm sạch tài liệu trước khi chunk (mục 5). Không thêm giám sát lúc chạy / vòng cải tiến liên tục vì nhóm chỉ dùng một model nhỏ trên laptop |
| 21/12 | Chốt sau review: lịch sử + đồng ý ở Supabase qua Express; laptop lấy dữ liệu qua route nội bộ Express; ngrok tới khi có tên miền; gộp `/chat` cũ; Phần 1–5 bắt buộc; LangGraph từ đầu; spike không đạt thì sinh trên Groq; thêm nhánh lai sql + rag, so sánh, gợi ý theo hồ sơ; bắt đầu không chờ MUST |
| 21/12 | Không dùng Airflow: pipeline dữ liệu điều phối bằng CLI (RAM M2 8 GB), DAG chỉ vẽ sơ đồ. Dashboard dùng **Grafana thật** đọc Postgres local: khi có log chat (Phần 2/3) thêm bảng `turn_metrics` (conversationId đã băm, phiên bản A/B, ý định, độ trễ từng node, token vào/ra, số lần gọi tool, model + revision, thời điểm) và service Grafana trong `chatbot/docker-compose.yml` (127.0.0.1, `mem_limit` ~200m, datasource Postgres và dashboard JSON nằm trong repo) |
| 21/12 | Sau spike T9: sinh local bằng `llama3.2:3b-instruct-q4_K_M`, `num_ctx` 4096, không nạp reranker local (giữ thứ tự RRF; rerank CPU ít ứng viên chỉ khi đo lại đạt); Groq qua `LLM_BASE_URL` là dự phòng khi demo |
| 21/12 | Phần 2 (sau "Duyệt" 23:06): spike chưa đạt đủ cổng nên theo luật khung cập nhật, **sinh qua Groq** (`LLM_BASE_URL`) khi có khóa; llama3.2 3b local là chế độ chọn bằng cấu hình (mặc định khi chưa có khóa). Reranker bge chạy trên laptop khi sinh ở Groq (`RERANK=bge`), tắt khi sinh local; A7 đo xác nhận. Kế hoạch: `ragChatbotPart2Plan.md` |
| 21/12 | Groq gói miễn phí: chấp nhận chờ khi bị giới hạn token / phút (client chờ theo `retry-after`, gọi lại ≤ 2 lần); nhiều người hỏi liên tục chậm 10–20 s. Chưa tách model / rút prompt |
| 22/12 | Người chưa đồng ý dùng AI vẫn chat được ở **chế độ cơ bản** (tra cứu cũ bằng regex + DB, không gửi gì cho laptop / LLM); đồng ý mới bật trợ lý AI. Đúng mục 6 thiết kế gốc; thay cách 403 của bản Đợt B |
