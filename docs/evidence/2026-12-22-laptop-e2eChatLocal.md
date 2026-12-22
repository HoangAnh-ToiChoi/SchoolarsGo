# 2026-12-22 · Laptop M2 + ngrok · Chạy thử end-to-end trang /chat (Express local → chatbot qua tunnel)

> **SSE qua Vercel/Railway CHƯA kiểm; đây là chạy local, DB local.** Frontend (Vite) và backend Express chạy trên laptop, DB là Supabase local riêng (không dùng Supabase production). Chỉ đoạn Express → chatbot đi qua tunnel ngrok thật (`https://ten-domain.ngrok-free.dev`).

| Mục | Giá trị |
|---|---|
| Thời gian | 09:58 – 10:20 giờ VN (22/12/2026) · khoảng 22 phút |
| Code Express + FE | nhánh `feat/chatAiExpress` commit `026c0d5` (+ `0a10a99` chỉ sửa script seed, xem dưới) |
| Code chatbot | nhánh `feat/chatbotPart1` commit `4c1026e` (lượt trước 10:12), `d6d905e` (sau khi khởi động lại ở kịch bản 6) |
| Runtime | MacBook M2 8 GB · chatbot `CHATBOT_MODE=live`, `ENCODE_DEVICE=mps` · LLM Groq `openai/gpt-oss-20b` · Qdrant + Postgres chatbot (Docker) |
| DB Express | Supabase CLI local, project riêng chỉ bật `db` + `rest` + `kong` (cổng khác bộ mặc định), chạy `npm run migrate` 000 → 028 trên máy (localhost) |
| Dữ liệu | 111 học bổng công khai (file xuất `chatbot/.data/scholarships.jsonl`, giữ id + slug) · tài khoản test từ `scripts/seedTestUser.js` |
| Khóa | `CHATBOT_KEY` thử ngẫu nhiên 64 ký tự hex chỉ cho lần chạy này (biến môi trường thắng `--env-file`, kiểm bằng config loader so sha256 rút gọn); `INTERNAL_KEY`, JWT secret ngẫu nhiên riêng. Không ghi khóa vào repo. Cuối buổi chatbot chạy lại bằng khóa gốc trong `.env` (ký thử bằng khóa gốc → 400 `INVALID_REQUEST`, tức chữ ký đúng) |
| Đo | Client Node gọi thẳng `POST /api/chatAi/messages` (cookie đăng nhập), TTFT = từ lúc gửi POST tới sự kiện `token` đầu; số từng bước lấy từ `turn_metrics` của chatbot. Giao diện kiểm bằng Playwright 1280×800 |

## Kết quả 8 kịch bản

| # | Kịch bản | Kết quả | Chi tiết |
|---|---|---|---|
| 1 | Chế độ AI có nguồn [n] | Đạt | `mode: "ai"` → `step` understand/retrieve/rerank/generate → `token` → `sources` (đường dẫn `/scholarships/<slug>`, mở được trang chi tiết local) → `done` có `messageId`. Câu trả lời trích `[1]`, `[2]`. **Lỗi tìm thấy:** một câu trả lời viết `<source n="1">` thay vì `[1]` → sửa ở chatbot (`d6d905e`) |
| 2 | Câu nối tiếp "còn hạn nộp thì sao" | Đạt | Sau câu về Swiss Government Excellence: `intent = sql`, trả "Hạn nộp hồ sơ là 31/12/2026 … [1]", nguồn [1] đúng học bổng đó. TTFT 3,0 s |
| 3 | Câu ngoài phạm vi ("công thức nấu phở bò") | Đạt | `intent = outOfScope`, câu từ chối mẫu, không có `sources`. TTFT 1,2 s |
| 4 | Người chưa đồng ý | Đạt | `mode: "basic"` ngay (0,12 s), trả lời bằng tra cứu. ngrok inspector (`127.0.0.1:4040`) không có `POST /v1/chat` nào trong lượt đó. Lưu ý: `GET /api/chatAi/status` vẫn gọi `GET /health` của laptop (không ký, không chứa dữ liệu người dùng) |
| 5 | Đồng ý rồi rút lại | Đạt | Rút lại (API và nút "Rút lại đồng ý" trên trang) → câu tiếp theo `mode: "basic"`, không có `POST /v1/chat` mới; bật lại qua hộp thoại đồng ý (ô "Tôi đồng ý" bắt buộc, ô chia sẻ câu hỏi không tích sẵn) → AI |
| 6 | Tắt chatbot giữa lượt / tắt hẳn / bật lại | Đạt | Ctrl-C uvicorn ở bước retrieve: Express phát `error {code: "CHATBOT_OFFLINE"}` + `done` (14,8 s), lưu câu trả lời `incomplete = true`, trang hiện "Câu trả lời bị ngắt giữa chừng". Tắt hẳn: `status.online = false`, câu hỏi trả `mode: "basic"` sau 0,3–0,5 s. Bật lại: lượt sau `mode: "ai"` bình thường (cache `/health` 60 s nên `status` có thể còn báo offline thêm tối đa 60 s) |
| 7 | Thử lại không lưu trùng câu hỏi | Đạt | Gửi 2 lần cùng `clientMessageId`, hội thoại mới (`conversationId` null cả 2 lần): DB có **1** dòng `user`, cả 2 lần cùng `conversationId`; mỗi lần thử có một câu trả lời `assistant` riêng (2 dòng) |
| 8 | Xem và xóa hội thoại | Đạt | Danh sách 10 hội thoại mới trước; mở lại thấy đủ tin + nguồn + nhãn "Chế độ cơ bản". Xóa (API và nút thùng rác + hộp thoại xác nhận) → 200, đọc lại 404 `CONVERSATION_NOT_FOUND`, 0 tin còn trong DB; xóa lần 2 → 404. **Nhỏ:** sau khi xóa hội thoại đang mở, trang gọi lại `GET /conversations/<id>` một lần → 404 (console + log backend), giao diện vẫn về "Hội thoại mới" đúng |

## TTFT qua Express

| Giờ | Intent | understand | rag | rerank | sql | generate | TTFT chatbot | TTFT qua Express |
|---|---|---|---|---|---|---|---|---|
| 10:05:01 | rag (lạnh: nạp bge-m3 + reranker) | 1,4 s | 18,5 s | 32,2 s | | 2,7 s | 55,9 s | 56,4 s |
| 10:05:47 | rag | 1,5 s | 13,6 s | 12,0 s | | 1,2 s | 28,3 s | 29,7 s |
| 10:06:32 | rag | 1,9 s | 23,5 s | 9,2 s | | 1,6 s | 36,5 s | 38,3 s |
| 10:07:57 | sql (câu nối tiếp) | 1,6 s | | | 0,07 s | 0,7 s | 2,4 s | 3,0 s |
| 10:08:01 | outOfScope | 1,0 s | | | | | 1,0 s | 1,2 s |
| 10:08:49 | rag | 1,1 s | 14,0 s | 15,9 s | | 1,3 s | 32,6 s | 32,9 s |
| 10:09:44 | rag (thử lại) | 1,1 s | 32,5 s | 16,4 s | | 1,1 s | 51,4 s | 51,8 s |
| 10:12:58 | rag (sau khởi động lại, reranker lạnh) | 1,6 s | 2,7 s | 30,7 s | | 1,8 s | 36,7 s | 37,0 s |
| 10:15:21 | rag (trên giao diện) | 1,4 s | 14,0 s | 23,4 s | | 1,2 s | 40,2 s | (đo ở trang, ~40 s) |

- Express + tunnel thêm 0,3–1,8 s so với số đo trong chatbot.
- Câu SQL / ngoài phạm vi nhanh (1–3 s). Câu RAG ấm chậm: TTFT 29–52 s, phần lớn ở `rag` (encode bge-m3 trên MPS, 13–33 s) và `rerank` (9–23 s). Cùng lúc máy chạy thêm Supabase local + Vite + Node nên RAM 8 GB bị swap nhiều; lần đo tunnel sáng 22/12 (chỉ chatbot) TTFT ấm 2,0–2,4 s là câu không qua rerank. Cần đo lại RAG khi chỉ chạy chatbot, và cân nhắc bớt reranker / giảm ứng viên.

## Ảnh

### 1. Hội thoại có nguồn và câu nối tiếp

![Hội thoại AI có nguồn [n], câu nối tiếp và một lượt chế độ cơ bản](images/2026-12-22-laptop-e2eChatLocal-01.png)

- Câu nối tiếp "còn hạn nộp thì sao" trả đúng hạn 31/12/2026 kèm [1] trỏ tới học bổng của câu trước; lượt sau khi rút đồng ý có nhãn "Chế độ cơ bản".

### 2. Câu trả lời AI mới trên giao diện

![Câu trả lời AI có trích [1] và danh sách nguồn](images/2026-12-22-laptop-e2eChatLocal-02.png)

![Đang chờ: "Đang chọn nguồn phù hợp nhất"](images/2026-12-22-laptop-e2eChatLocal-03.png)

### 3. Rút lại đồng ý → chế độ cơ bản, hộp thoại bật lại

![Chế độ cơ bản sau khi rút lại đồng ý](images/2026-12-22-laptop-e2eChatLocal-04.png)

![Hộp thoại đồng ý: ô bắt buộc và ô chia sẻ câu hỏi không tích sẵn](images/2026-12-22-laptop-e2eChatLocal-05.png)

### 4. Xóa hội thoại và lượt bị ngắt

![Hộp thoại xác nhận xóa hội thoại](images/2026-12-22-laptop-e2eChatLocal-06.png)

![Lượt bị ngắt khi tắt chatbot giữa chừng](images/2026-12-22-laptop-e2eChatLocal-07.png)

## Lỗi tìm thấy và commit sửa

| Lỗi | Sửa | Commit |
|---|---|---|
| gpt-oss-20b đôi khi chép thẻ `<source n="1">` vào câu trả lời thay vì `[1]`, FE không hiện trích nguồn | `chatbot/llm/citations.py`: đổi thẻ thành `[k]` ngay khi stream (thẻ bị cắt qua nhiều token vẫn nhận ra), bỏ `</source>`; 6 test mới | `d6d905e` (`feat/chatbotPart1`) |
| `scripts/seedTestUser.js` tạo tài khoản chưa xác minh email → đăng nhập 403 `EMAIL_NOT_VERIFIED` (từ migration 024) | Tạo sẵn `email_verified_at`, chạy lại thì bù cho tài khoản cũ | `0a10a99` (`feat/chatAiExpress`) |

## Nhận xét

- Luồng /chat chạy đúng cả 8 kịch bản với Express local + chatbot qua tunnel thật; người chưa đồng ý / đã rút đồng ý không gửi lượt chat nào tới laptop.
- Chưa sửa (ghi lại để làm sau):
  1. Chế độ cơ bản trả "Trợ lý AI đang tạm dừng để nâng cấp" cả khi lý do là người dùng chưa đồng ý (câu chữ của `chat.service` cũ), và không hiểu câu nối tiếp (liệt kê học bổng chung).
  2. Xóa hội thoại đang mở: FE gọi lại `GET /conversations/<id>` một lần trước khi rời trang (404 thừa; nguyên nhân: `removeQueries` chạy trước khi URL đổi trong `startTransition`).
  3. Supabase CLI local mở cổng ra `0.0.0.0`; buổi này đã tắt stack ngay sau khi thử.
- RAG ấm 29–52 s tới chữ đầu trên M2 8 GB khi chạy kèm cả stack web: cần đo lại khi chỉ chạy chatbot trước khi chốt cấu hình rerank.
- Việc tiếp: kiểm SSE qua Vercel (rewrite `/api`) + Railway (Express) — chưa làm.
