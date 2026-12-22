# Bản preview chat AI (Railway + Vercel, dùng chung DB production)

Để thử `/chat` mới (nhánh `feat/chatAiExpress`) qua Internet trước khi merge. Backend preview **dùng chung Supabase production**, nên preview không được làm gì ngoài trả lời request của người thử.

## Railway — service backend `scholarsgo-chat-preview`

| Biến | Giá trị | Ai đặt |
|---|---|---|
| `JOBS_ENABLED` | `false` — không bật cron nào (nhắc hạn, báo học bổng, bản tin tuần, kéo học bổng, dọn dẹp); log khởi động có dòng `⏸  JOBS_ENABLED=false` | Claude |
| `AUTO_MIGRATE` | **không đặt** — `preDeployCommand` bỏ qua migration | — |
| `MAIL_AUTH_USER`, `GOOGLE_API_PASSWORD` | **không đặt** — không gửi mail (đăng ký / quên mật khẩu chỉ ghi log) | — |
| `NODE_ENV` | `production` (cookie `secure`, guard JWT) | Claude |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | ngẫu nhiên mới, riêng preview, khác nhau, ≥ 32 ký tự | Claude |
| `CHATBOT_URL` | `https://<NGROK_DOMAIN>` | Claude |
| `INTERNAL_KEY` | ngẫu nhiên ≥ 32 ký tự, khác `CHATBOT_KEY` | Claude |
| `FRONTEND_URL`, `CORS_ORIGINS` | domain Vercel preview | Claude |
| `PG_HOST`, `PG_PORT`, `PG_DATABASE`, `PG_USER`, `PG_PASSWORD`, `PG_SSL` | như production | Người giữ khóa, tự dán trên dashboard |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | như production (model dùng Supabase client) | Người giữ khóa |
| `CHATBOT_KEY` | trùng `CHATBOT_KEY` trong `chatbot/.env` của laptop | Người giữ khóa |

Không cần cho luồng chat: `GEMINI_*`, `INGESTION_USE_AI` (chỉ job kéo học bổng), `RANK_*` (gợi ý, mặc định tắt), `SENTRY_DSN`, `GOOGLE_CLIENT_ID` (đăng nhập Google — đặt nếu muốn thử nút Google).

## Vercel — project `scholarsgo-chat-preview`

`BACKEND_URL` / `RAILWAY_API_ORIGIN` trỏ domain Railway ở trên (xem `frontend/.env.production.example`).

## Xong khi

- Log khởi động Railway có `JOBS_ENABLED=false`, không có dòng bật cron.
- `https://<vercel-preview>/api/health` 200; `/chat` stream từng phần.
- Thử xong: xóa project preview hoặc tắt service; tắt tunnel ngrok.
