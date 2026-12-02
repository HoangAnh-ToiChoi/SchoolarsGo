# PR 2: Kiểm phiên mỗi request + vá auth cơ bản

Nguồn: issue #58 (phần "Auth đang thiếu…"). Đã chốt: **đá luôn**, tức mỗi request có đăng nhập đều hỏi DB, không cache.

## Người dùng thấy gì

- Admin khóa tài khoản của Nam hoặc hạ quyền admin của Nam: ngay lần bấm tiếp theo, Nam nhận 401 và bị đưa về đăng nhập (hoặc mất quyền admin).
- Lan bấm "đăng xuất máy B": máy B bị đá ngay lần bấm tiếp theo, không còn dùng tiếp được 15 phút.
- Trang tài khoản có thêm form **Đổi mật khẩu** (mật khẩu cũ + mật khẩu mới). Đổi xong thì các máy khác bị đăng xuất, máy đang dùng vẫn giữ.
- Đăng ký hoặc đặt lại mật khẩu thì mật khẩu phải có ít nhất 8 ký tự.

## Đối chiếu issue #58 với code (02/12/2026)

| Mục | Trạng thái |
|---|---|
| #1 access token không kiểm phiên | **Làm ở PR này** |
| #2 khóa / đổi role chưa có hiệu lực ngay | **Làm ở PR này** |
| #3 chưa có đổi mật khẩu | **Làm ở PR này** |
| #4 xác minh email, #7 lộ email đã tồn tại | Chuyển sang PR 3 (`docs/emailVerification/`) |
| #5 email chưa chuẩn hóa | Đã xong (`auth.validation.js` có `trim().toLowerCase()`) |
| #6 mật khẩu tối thiểu 6 ký tự | **Làm ở PR này**: nâng lên 8 |
| #8 chống dò mật khẩu chỉ theo IP | Đã đếm theo IP + email. **Làm ở PR này**: thêm bộ đếm chỉ theo email |
| #9 token reset | Token mới đã ghi đè token cũ. **Làm ở PR này**: kiểm `is_active` khi reset |
| #10 JWT thiếu `aud` | PR 1 làm. PR nào merge trước thì làm |
| #11 `process.env.FRONTEND_URL` | Đã xong (`getFrontendUrl()`) |
| #12 số ma thuật | **Làm ở PR này** → `constants/auth.js` |
| #13 `SELECT *` / `RETURNING *` trong `session.model` | **Làm ở PR này** |
| #14 `try/catch` trong `auth.js` | **Làm ở PR này** (viết lại middleware) |
| #15 ternary lồng trong `#deviceName` | **Làm ở PR này** |
| #16 `sha256` viết hai lần | **Làm ở PR này**: dùng `tokenService.hashToken` |

## Hướng làm

Toàn bộ câu hỏi "người này còn hợp lệ không" gom vào `sessionService.authenticate(token)`. Middleware `auth` chỉ còn gọi hàm này. 46 route đang dùng `auth` không phải sửa dòng nào; `requireRole` tự đọc được role mới nhất từ DB.

Cái giá: mỗi request có đăng nhập tốn thêm 1 query tra theo khóa chính (`user_sessions.id`), kèm JOIN `users`.

## Cấu trúc thư mục

```
backend/src/
  middlewares/auth.js               ✎ auth, optionalAuth thành async, chỉ gọi sessionService.authenticate(token)
                                       bỏ try/catch/next; optionalAuth: token hỏng hoặc phiên chết thì coi như khách
  services/session.service.js       ✎ + authenticate(token) → { id, sid, role }
                                       + requireActive(sessionId)   (nếu PR 1 chưa làm)
                                       + endOthers(userId, currentSessionId)
                                       #deviceName bỏ ternary lồng; số ma thuật chuyển sang constants
  models/session.model.js           ✎ + findActiveWithUser(sessionId)   (nếu PR 1 chưa làm)
                                       + revokeOthersForUser(userId, sessionId, reason)
                                       findById bỏ SELECT *, rotate bỏ RETURNING *
  services/token.service.js         ✎ aud cho access / refresh   (nếu PR 1 chưa làm)
  services/auth.service.js          ✎ + changePassword(userId, sessionId, currentPassword, newPassword)
                                       sha256 → tokenService.hashToken; resetPassword kiểm is_active
  controllers/auth.controller.js    ✎ + changePassword
  routes/auth.routes.js             ✎ + PATCH /auth/password (auth, changePasswordLimiter, validate)
  validations/auth.validation.js    ✎ mật khẩu tối thiểu 8 ký tự; + changePasswordSchema
  middlewares/rateLimiter.js        ✎ + changePasswordLimiter; + loginEmailLimiter (chỉ theo email)
  constants/auth.js                 ★ SESSION_TTL_MS, REFRESH_RACE_WINDOW_MS, MAX_ACTIVE_SESSIONS,
                                       RESET_TOKEN_TTL_MS, PASSWORD_MIN_LENGTH
  constants/errors.js               ✎ + WRONG_CURRENT_PASSWORD
  controllers/authCookie.controller.js ✎ dùng SESSION_TTL_MS thay 7 * 86400000
  docs/swagger/auth.paths.js        ✎ + PATCH /auth/password
backend/tests/contracts/
  session.service.contract.test.js  ✎ authenticate: phiên sống / bị thu hồi / user bị khóa / role vừa đổi / token hỏng
  auth.service.contract.test.js     ✎ changePassword: đúng / sai mật khẩu cũ / không thấy user

frontend/src/
  pages/profile/components/changePasswordForm/   ★ form đổi mật khẩu (index.jsx)
  pages/profile/hooks/useChangePassword.js       ★ mutation + toast, đăng ký trong hooks/index.js
  services/auth.service.js          ✎ + changePassword
  utils/apiClient.js                (kiểm) nhận SESSION_REVOKED / ACCOUNT_LOCKED thì đăng xuất hẳn, không refresh lặp
  pages/register, pages/resetPassword (sửa câu chữ + kiểm phía FE) tối thiểu 8 ký tự
```

★ mới · ✎ sửa · Không cần migration.

## Việc BE

- [ ] `findActiveWithUser(sessionId)`: một query
      `SELECT s.id, s.user_id, u.role, u.is_active FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`.
- [ ] `authenticate(token)`: `verifyAccess` → `findActiveWithUser(sid)` → không thấy thì `SESSION_REVOKED`, bị khóa thì `ACCOUNT_LOCKED` → trả `{ id, sid, role }` với **role lấy từ DB**.
- [ ] `auth` / `optionalAuth` viết lại theo Express 5 (async, lỗi tự rơi xuống `errorHandle`).
- [ ] `changePassword`: kiểm mật khẩu cũ → hash mật khẩu mới → `endOthers` (giữ phiên hiện tại).
- [ ] `resetPassword`: user `is_active = false` thì không cho đặt lại.
- [ ] `loginEmailLimiter`: chỉ đếm lần sai, ngưỡng cao hơn bộ IP + email để kẻ xấu khó khóa tài khoản người khác.
- [ ] Dọn số ma thuật, `SELECT *`, `#deviceName`, `sha256`.
- [ ] Contract test như cấu trúc trên.

## Việc FE

- [ ] Form đổi mật khẩu trong trang profile, đủ 4 trạng thái theo R1–R11: đang gửi, lỗi sai mật khẩu cũ, thành công, lỗi mạng có thử lại.
- [ ] Kiểm `apiClient`: 401 `SESSION_REVOKED` / `ACCOUNT_LOCKED` thì xóa phiên local, `queryClient.clear()` rồi về `/login`, không vòng refresh.
- [ ] Đổi kiểm tra và câu chữ "tối thiểu 8 ký tự" ở đăng ký và đặt lại mật khẩu.

## Xong khi

- [ ] Thu hồi phiên máy B → request tiếp theo của máy B nhận 401.
- [ ] Khóa tài khoản → request tiếp theo nhận 401. Hạ quyền admin → vào trang admin nhận 403 ngay.
- [ ] Đổi mật khẩu → máy khác bị đá, máy hiện tại vẫn dùng được.
- [ ] `npm run lint` + `npm run test:contract` + `npm run test:integration` (BE), `npm run lint` + `npm run test` + `npm run build` (FE) đều qua.
