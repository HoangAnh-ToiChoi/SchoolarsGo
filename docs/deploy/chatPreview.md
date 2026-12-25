# Bản preview chat AI (Render free + Vercel, dùng chung DB production)

Để thử `/chat` mới (nhánh `feat/chatAiExpress`) qua Internet trước khi merge. Backend preview **dùng chung Supabase production**, nên preview không được làm gì ngoài trả lời request của người thử.

> Cập nhật 26/12/2026: `render.yaml` ở gốc repo nay là cấu hình **production** của nhóm (`docs/release.md`), không có service preview.
> Cấu hình preview mô tả dưới đây chỉ còn trên nhánh `feat/chatAiExpress`, nơi thư mục API vẫn tên `backend/`.

## Render — service backend `scholarsgo-chat-preview` (gói free)

Railway hết trial nên preview chạy trên Render free (quyết định 22/12). Cấu hình nằm ở `render.yaml` gốc repo:
vùng Singapore, `rootDir: backend`, nhánh `feat/chatAiExpress`, `autoDeployTrigger: off`, health check `/api/health`,
start không chạy migrate / seed. Service ngủ sau 15 phút không có request, lần gọi sau chờ khoảng 1 phút.

**Tạo service:** đăng nhập Render → mở
`https://render.com/deploy?repo=https://github.com/boppyorca/SchoolarsGo/tree/feat/chatAiExpress` (Blueprint đọc
`render.yaml` của nhánh đó) → Render hỏi các biến `sync: false` bên dưới → Apply. Hoặc Dashboard → New → Blueprint,
chọn repo + nhánh `feat/chatAiExpress`.

Biến `generateValue` (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `INTERNAL_KEY`) Render tự sinh, không cần dán.
`INTERNAL_KEY` chỉ dùng khi laptop kéo học bổng qua route nội bộ; muốn dùng thì chép giá trị từ dashboard sang
`chatbot/.env` của laptop.

| Biến dán tay (`sync: false`) | Lấy ở đâu |
|---|---|
| `PG_HOST`, `PG_PORT`, `PG_DATABASE`, `PG_USER`, `PG_PASSWORD` | giống backend production: Supabase → Project Settings → Database → Connection pooling (hoặc file `.env.production` của người giữ khóa) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API |
| `CHATBOT_KEY` | trùng `CHATBOT_KEY` trong `chatbot/.env` của laptop |
| `CHATBOT_URL` | `https://<NGROK_DOMAIN>` của laptop (domain tĩnh ngrok) |
| `FRONTEND_URL` | URL Vercel preview (điền sau khi tạo Vercel; tạm điền `https://example.invalid`) |
| `CORS_ORIGINS` | cùng URL Vercel preview |

## Railway (không dùng — trial hết hạn)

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

`BACKEND_URL` trỏ domain của backend preview ở trên (xem `ScholarGo-ui/.env.production.example`).

## Xong khi

- Log khởi động Railway có `JOBS_ENABLED=false`, không có dòng bật cron.
- `https://<vercel-preview>/api/health` 200; `/chat` stream từng phần.
- Thử xong: xóa project preview hoặc tắt service; tắt tunnel ngrok.
