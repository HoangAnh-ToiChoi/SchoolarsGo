# BE ký JWT Supabase cho websocket Realtime + vá các lỗ cơ bản của auth

## Bối cảnh

Hiện FE nối Supabase Realtime chỉ bằng **anon key** (`ScholarGo-ui/src/utils/realtime.js`) và nghe kênh `user:<users.realtime_topic>`. Supabase không biết người đang nghe là ai. Ai biết được tên kênh là nghe được. Kênh `scholarships` đang public. Chi tiết: `docs/websocket/handoff-realtime.md`, `ScholarGo-api/scripts/migrations/010_realtimeSignals.sql`.

## Việc cần làm: BE cấp token Supabase cho websocket

- [ ] Thêm `SUPABASE_JWT_SECRET` vào `configs/supabase.js` (hàm `getSupabaseJwtSecret()`), cập nhật `.env.local.example` và `.env.production.example`.
- [ ] **Kiểm trước:** dự án Supabase dùng JWT secret HS256 (legacy) hay signing key bất đối xứng. Nếu là bất đối xứng thì BE không tự ký HS256 được, phải đổi hướng.
- [ ] `token.service.js`: thêm `signRealtime({ userId })` ký bằng secret Supabase, claim `sub`, `role: 'authenticated'`, `aud: 'authenticated'`, sống 1 giờ (hằng số trong `constants/`). Không dùng chung secret với `JWT_ACCESS_SECRET`.
- [ ] Endpoint `GET /auth/realtimeToken` (có `auth`) trả `{ token, expires_at }`.
- [ ] Migration `011_realtimePrivateChannels.sql`: bật RLS trên `realtime.messages`, policy chỉ cho `authenticated` đọc topic `user:<realtime_topic>` của chính mình (theo `auth.uid()`); trigger đổi sang `realtime.send(..., true)` (kênh private). Kênh `scholarships` giữ public.
- [ ] FE: lấy token từ endpoint → `supabase.realtime.setAuth(token)`, kênh `{ config: { private: true } }`, xin token mới trước khi hết hạn và khi đăng xuất thì gỡ kênh.
- [ ] Contract test cho `signRealtime` + endpoint.

## Auth đang thiếu một số thứ cơ bản (nên làm cùng hoặc ngay sau)

### Bảo mật

1. **Access token không kiểm phiên.** `middlewares/auth.js` chỉ `jwt.verify`, không xem `user_sessions.revoked_at`. Đăng xuất, "đăng xuất thiết bị", đặt lại mật khẩu xong thì access token cũ vẫn dùng được tới 15 phút. Token Realtime sống 1 giờ còn lâu hơn, nên endpoint cấp token phải kiểm phiên còn sống.
2. **Khóa tài khoản / đổi role không có hiệu lực ngay.** `is_active` chỉ kiểm lúc login và refresh; `role` nằm trong token nên admin bị hạ quyền vẫn giữ quyền admin tới khi token hết hạn.
3. **Không có đổi mật khẩu khi đang đăng nhập** (cần mật khẩu cũ, xong thu hồi các phiên khác).
4. **Không xác minh email khi đăng ký.** Đăng ký bằng email người khác được.
5. **Email không chuẩn hóa.** `auth.validation.js` không `trim().toLowerCase()`, `A@x.com` và `a@x.com` thành 2 tài khoản / đăng nhập lệch.
6. **Mật khẩu tối thiểu 6 ký tự**, không có quy tắc nào khác. Nên ≥ 8.
7. **Lộ email tồn tại:** đăng ký trả `USER_EXISTS`; `forgotPassword` trả về sớm khi không có user (khác thời gian xử lý).
8. **Chống dò mật khẩu chỉ theo IP** (`authLimiter` 5 lần / 15 phút). Không giới hạn theo tài khoản, đổi IP là thử tiếp.
9. **Đặt lại mật khẩu không kiểm `is_active`**; token reset cũ không bị xóa khi xin token mới (kiểm lại `saveResetToken`).
10. **JWT không có `iss` / `aud`.** Khi thêm token Supabase thì cần `aud` để hai loại token không dùng lẫn được.

### Quy ước code (CLAUDE.md)

11. `auth.service.js` đọc thẳng `process.env.FRONTEND_URL` (mục 4.6: phải qua `configs/`).
12. Số ma thuật lặp lại: `7 * 86400000` (session.service, authCookie.controller), `60 * 60 * 1000`, `30000` (cửa sổ refresh race), `OFFSET 2` (giới hạn 3 thiết bị) → đưa vào `constants/auth.js`.
13. `session.model.js`: `findById` dùng `SELECT *`, `rotate` dùng `RETURNING *` (mục 4.10).
14. `auth.js`: `optionalAuth` nuốt lỗi bằng `catch (_error)`; `auth` có `try/catch/next` (Express 5 không cần với middleware đồng bộ, có thể bỏ).
15. `session.service.js` `#deviceName` dùng ternary lồng 4 tầng; nhiều dòng > 3 thao tác (mục 4.5).
16. `sha256` viết hai lần (`tokenService.hashToken` và trong `auth.service`) → dùng chung một chỗ.

## Xong khi

- FE nghe kênh user bằng token do BE ký, đổi sang anon key thì không nghe được kênh user.
- Thu hồi phiên thì không xin được token Realtime mới.
- `npm run lint` + `npm run test:contract` qua.
