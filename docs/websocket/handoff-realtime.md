# Handoff: ScholarsGo, kéo dev, dọn env, migration, thiết kế token Realtime

Ngày: 2026-11-25. Repo: `d:\WorkSpace\SchoolarsGo-main` (nhánh `dev`, remote HoangAnh-ToiChoi/SchoolarsGo). Người dùng gọi là "sếp", Claude xưng "ghost" (xem `~/.claude/CLAUDE.md`).

## Đã làm xong
- `git pull --ff-only origin dev`: de710aa, 20 commit mới. 7 PR gộp sáng nay (#49 Sentry, #50 cache/đổi user, #48 tắt LLM chat/gợi ý, #51 perf truy vấn, #52 giảm JS, #55 Realtime, #53 kéo học bổng mỗi 2h).
- `git submodule update --init` (4 submodule trong `vendor/`), `npm install` cho `ScholarGo-api` và `ScholarGo-ui`.
- Dọn env trong `ScholarGo-api/`: xóa `.env.cloud` (đã gitignore), `git mv .env.example .env.local.example`, tạo `.env.production.example` (đổi NODE_ENV, COOKIE_SAME_SITE=none, CORS_ORIGINS, FRONTEND_URL). `.env` thật giữ nguyên, backend vẫn đọc `.env`.
- Áp dụng migration 009 và 010 lên Supabase cloud bằng `node scripts/applyMigration.js --file=... --allow-remote` (script chặn host không phải localhost, sếp đã đồng ý). Exit 0, chưa kiểm trực tiếp object trong DB.

## Trạng thái chưa commit
- `ScholarGo-api/.env.cloud.example` bị xóa (có từ trước), `.env.example` đổi tên thành `.env.local.example`, thêm `.env.production.example`, `package-lock.json` của BE và FE bị `npm install` sửa. Chưa commit gì.

## Còn tham chiếu tên env cũ (chưa sửa, sếp bảo chỉ dọn file)
`README.md` (26, 32, 37), `docs/api.md:14`, `docs/database.md:277`, `ScholarGo-api/scripts/README.md` (30, 46), `.claude/hooks/tests/conventions.test.mjs` (94, 99).
`ScholarGo-api/.env` còn thiếu `INGESTION_USE_AI` và `GEMINI_MODEL` (tùy chọn). Hook của repo cấm Claude đọc/ghi `.env`.


## Phiên "grilling" về Realtime (đang dở, chưa chốt)
Hiện trạng thật: FE nối Supabase Realtime chỉ bằng anon key (`ScholarGo-ui/src/utils/realtime.js`), nghe kênh `user:<users.realtime_topic>` (UUID do Postgres sinh, `ScholarGo-api/src/services/notification/notification.service.js` `getChannel`). Tín hiệu rỗng, FE nhận xong gọi lại API bằng JWT của BE. Supabase không biết user là ai. Kênh `scholarships` public. Xem `ScholarGo-api/scripts/migrations/010_realtimeSignals.sql`.

Sếp muốn đổi: BE ký token Supabase rồi FE dùng token đó cho websocket (kênh private + RLS trên `realtime.messages`, trigger đổi `realtime.send(..., true)`, cần `SUPABASE_JWT_SECRET`, migration 011, FE `setAuth` và xin token mới khi hết hạn). Rủi ro cần kiểm: dự án Supabase có thể đã dùng signing key bất đối xứng, khi đó BE không tự ký HS256.

Sếp chưa trả lời 4 câu: (Q1) giữ tên kênh uuid ngẫu nhiên, đề xuất giữ; (Q2) kênh `scholarships` giữ public, đề xuất giữ; (Q3) token sống 1 giờ; (Q4) ghost viết kế hoạch ngắn để sếp giao BE/FE, đề xuất vậy, chưa sửa code. Cũng còn 2 câu vấn đáp sếp chưa trả lời: tại sao không nghe thẳng bảng `notifications`, và FE làm gì sau khi nhận tín hiệu.

## Quy tắc làm việc với sếp
Chỉ làm đúng phạm vi. "review/kiểm tra" chỉ đọc. Việc khó hoàn tác (migration cloud, commit, push) chỉ làm khi sếp yêu cầu rõ. Giải thích ngắn, so với React/Express, văn phong đàn anh hoặc hỏi ngược. Sếp cần giải thích code cho thầy vấn đáp.

## Skill nên gọi
- `grilling`: tiếp tục chốt thiết kế token Realtime với sếp (tiếng Việt).
- `new-migration`: nếu sếp đồng ý làm migration 011 (policy RLS, trigger private).
- `new-endpoint`: nếu thêm endpoint cấp token Supabase.
- `review-diff` và `verify`: trước khi commit hoặc mở PR.
