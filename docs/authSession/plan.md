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
| #8 chống dò mật khẩu chỉ theo IP | Đã đếm theo IP + email. **Làm ở PR này**: thay bằng khóa đăng nhập tăng dần theo email, lưu trong DB (mục "Khóa đăng nhập tăng dần" bên dưới) |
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

## Khóa đăng nhập tăng dần theo email (thêm theo yêu cầu 03/12/2026)

### Người dùng thấy gì

- Nam gõ sai mật khẩu. Từ khi còn **3 lần**, form hiện cảnh báo: "Còn 3 lần thử, sai nữa sẽ bị khóa 10 phút".
- Sai lần thứ **10**: khóa **10 phút**. Form hiện đồng hồ đếm ngược, nút Đăng nhập tắt tới khi hết giờ. Lúc đang khóa, nhập **đúng** mật khẩu cũng không vào được.
- Hết khóa, sai thêm **5 lần** là khóa lần 2, **gấp đôi: 20 phút**.
- Hết khóa lần 2, sai thêm **5 lần** là lần khóa thứ 3: **block email**. Form hiện thông báo kèm link "Quên mật khẩu".
- Nam bấm Quên mật khẩu, đặt lại qua link trong email là được mở block. Admin cũng mở được: ở trang Quản lý người dùng, người đang bị khóa hiện nhãn "Khóa đăng nhập tạm" hoặc "Bị block đăng nhập" kèm nút chìa khóa. Đăng nhập đúng cũng xóa sạch bộ đếm.

| Bước | Điều kiện | Thông báo | Mã |
|---|---|---|---|
| Cảnh báo | còn ≤ 3 lần trước khi khóa | còn N lần, sai nữa khóa M phút (hoặc khóa hẳn) | 401 `INVALID_CREDENTIALS` + `errors.attempts_left` |
| Khóa 1 | 10 lần sai | thử lại sau 10 phút, có đếm ngược | 429 `LOGIN_TEMP_LOCKED` + `errors.retry_after_seconds` |
| Khóa 2 | thêm 5 lần sai | thử lại sau 20 phút | 429 `LOGIN_TEMP_LOCKED` |
| Block | thêm 5 lần sai (khóa thứ 3) | email bị khóa, dùng Quên mật khẩu | 403 `LOGIN_BLOCKED` |

### Kỹ thuật

- **Lưu trong DB, không trong RAM:** migration `021_loginLockout.sql` thêm 4 cột vào `users`. pm2 restart không xóa trạng thái khóa; block "luôn" cũng cần bền.
- **Không dùng thư viện:** `rate-limiter-flexible` chỉ lo phần "đếm rồi khóa N phút", còn mức 3 block hẳn và mở bằng đặt lại mật khẩu vẫn phải tự viết. Tự viết ít code hơn và dùng chung bảng `users`.
- **Cập nhật nguyên tử:** `loginLock.model.js` tăng bộ đếm bằng một câu UPDATE, đổi mức khóa bằng so sánh mức cũ (`WHERE login_lock_level = $cũ`), nên nhiều request sai cùng lúc chỉ khóa một lần và không lọt đếm.
- **Luật nằm ở `utils/auth/loginLockout.js`** (hàm thuần, có test), hằng số ở `constants/auth.js` (`LOGIN_*`), nghiệp vụ ở `services/auth/loginLock.service.js`.
- **Bỏ hai bộ đếm RAM cũ** (`loginLimiter` 5 lần / IP + email, và `loginEmailLimiter` dự kiến ở bản plan trước): bộ 5 lần chặn người dùng sớm hơn ngưỡng 10 của luật mới. Còn `loginIpLimiter` (50 lần / 15 phút / IP) chống dò nhiều email từ một IP.
- **Email không tồn tại** không có dòng để đếm, luôn báo sai chung.
- **Đánh đổi có chủ ý:** ai cũng gõ sai được để khóa email của người khác. Lối thoát cho chủ thật là Quên mật khẩu (link gửi về email nên chỉ chủ mở được), hoặc admin bấm nút chìa khóa ở trang Quản lý người dùng (`POST /admin/users/:id/unlockLogin`).
- **Cảnh báo "còn N lần" cho biết email có tồn tại hay không.** Hiện cũng đã lộ qua `USER_EXISTS` khi đăng ký; PR 3 (`docs/emailVerification/`) xử lý chung.

## Cấu trúc thư mục

```
ScholarGo-api/src/
  middlewares/auth.js               ✎ auth, optionalAuth thành async, chỉ gọi sessionService.authenticate(token)
                                       bỏ try/catch/next; optionalAuth: token hỏng hoặc phiên chết thì coi như khách
  services/auth/session.service.js       ✎ + authenticate(token) → { id, sid, role }
                                       + requireActive(sessionId)   (nếu PR 1 chưa làm)
                                       + endOthers(userId, currentSessionId)
                                       #deviceName bỏ ternary lồng; số ma thuật chuyển sang constants
  models/auth/session.model.js           ✎ + findActiveWithUser(sessionId)   (nếu PR 1 chưa làm)
                                       + revokeOthersForUser(userId, sessionId, reason)
                                       findById bỏ SELECT *, rotate bỏ RETURNING *
  services/auth/token.service.js         ✎ aud cho access / refresh   (nếu PR 1 chưa làm)
  services/auth/auth.service.js          ✎ + changePassword(userId, sessionId, currentPassword, newPassword)
                                       sha256 → tokenService.hashToken; resetPassword kiểm is_active
  controllers/auth/auth.controller.js    ✎ + changePassword
  routes/auth.routes.js             ✎ + PATCH /auth/password (auth, changePasswordLimiter, validate)
  validations/auth/auth.validation.js    ✎ mật khẩu tối thiểu 8 ký tự; + changePasswordSchema
  middlewares/rateLimiter.js        ✎ + changePasswordLimiter; bỏ loginLimiter (thay bằng khóa tăng dần trong DB)
  services/auth/loginLock.service.js     ★ khóa đăng nhập tăng dần (mục "Khóa đăng nhập tăng dần")
  models/auth/loginLock.model.js         ★ đếm / đổi mức khóa nguyên tử trên bảng users
  utils/auth/loginLockout.js             ★ hàm thuần: ngưỡng, thời gian khóa gấp đôi, giây còn lại
  scripts/migrations/021_loginLockout.sql ★ 4 cột khóa đăng nhập ở users
  constants/auth.js                 ★ SESSION_TTL_MS, REFRESH_RACE_WINDOW_MS, MAX_ACTIVE_SESSIONS,
                                       RESET_TOKEN_TTL_MS, PASSWORD_MIN_LENGTH
  constants/errors.js               ✎ + WRONG_CURRENT_PASSWORD
  controllers/auth/authCookie.controller.js ✎ dùng SESSION_TTL_MS thay 7 * 86400000
  docs/swagger/auth.paths.js        ✎ + PATCH /auth/password
ScholarGo-api/tests/contracts/
  session.service.contract.test.js  ✎ authenticate: phiên sống / bị thu hồi / user bị khóa / role vừa đổi / token hỏng
  auth.service.contract.test.js     ✎ changePassword: đúng / sai mật khẩu cũ / không thấy user

ScholarGo-ui/src/
  pages/profile/components/changePasswordForm/   ★ form đổi mật khẩu (index.jsx)
  pages/profile/hooks/useChangePassword.js       ★ mutation + toast, đăng ký trong hooks/index.js
  services/auth/auth.service.js          ✎ + changePassword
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
- [x] Khóa đăng nhập tăng dần theo email (10 lần → 10 phút, +5 lần → 20 phút, +5 lần → block), thay cho `loginEmailLimiter`.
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
- [ ] Sai 7 lần → form cảnh báo còn 3 lần; sai lần 10 → khóa 10 phút có đếm ngược, nhập đúng vẫn bị từ chối; khóa lần 3 → báo block kèm link Quên mật khẩu; đặt lại mật khẩu → đăng nhập được.
- [ ] `npm run lint` + `npm run test:contract` + `npm run test:integration` (BE), `npm run lint` + `npm run test` + `npm run build` (FE) đều qua.
