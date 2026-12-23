# PR 3: Xác minh email + không lộ email đã tồn tại

Nguồn: issue #58, mục #4 và #7. Hai mục này đi chung: muốn đăng ký mà không báo "email đã tồn tại" thì phải có luồng gửi mail.

## Người dùng thấy gì

- **Lan đăng ký** bằng email mới → màn hình báo "Kiểm tra hộp thư để xác minh tài khoản". Lan bấm link trong mail → trang `/verifyEmail` báo thành công → đăng nhập được.
- **Kẻ xấu đăng ký bằng email của Lan** (Lan đã có tài khoản) → màn hình hiện **y hệt** câu trên. Lan nhận mail "Có người vừa đăng ký bằng email của bạn, bạn đã có tài khoản, quên mật khẩu thì bấm đây". Kẻ xấu không biết email đó có tồn tại hay không.
- **Quên mật khẩu** với email không tồn tại → vẫn báo "Nếu email có tài khoản, bạn sẽ nhận được mail", và thời gian phản hồi bằng với email có thật.
- Chưa xác minh mà đăng nhập → báo "Email chưa xác minh", kèm nút **Gửi lại mail xác minh**.

## Cần sếp chốt trước khi code

- [x] **Tài khoản đang có:** bắt xác minh lại hết, **trừ admin** (sếp chốt 2026-12-04). Code miễn theo role, migration 024 đánh dấu admin đã xác minh.
- [x] **Chưa xác minh có được dùng không?** Không: không đăng nhập, phiên cũ bị chặn ở mọi request và khi làm mới.
- [x] **Link xác minh sống bao lâu?** 24 giờ.

**Trạng thái (2026-12-04):** đã làm BE + FE, migration 024 đã chạy trên Supabase, chưa commit. Integration test (`auth.test.js`, helper `registerUser`) đã sửa theo luồng mới nhưng chưa chạy ở máy (không có Docker). Phần quên mật khẩu tốn thời gian như nhau cho email có / không có: chưa làm.

## Cấu trúc thư mục

```
ScholarGo-api/scripts/migrations/0NN_emailVerification.sql   ★ số kế tiếp sau PR 1 (nếu có)
    users + email_verified_at TIMESTAMPTZ, verify_token VARCHAR(64), verify_token_expires TIMESTAMPTZ
    index một phần trên verify_token (WHERE verify_token IS NOT NULL), giống reset_token ở 002
    tài khoản cũ: UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL

ScholarGo-api/src/
  services/auth.service.js          ✎ register: không báo USER_EXISTS, không mở phiên; email có rồi thì gửi mail "đã có tài khoản"
                                       + verifyEmail(token), + resendVerification(email)
                                       login: chưa xác minh → EMAIL_NOT_VERIFIED
                                       forgotPassword: email không có thì vẫn mất thời gian tương đương
  models/auth.model.js              ✎ + saveVerifyToken, findByVerifyToken, markVerified
                                       findByEmailWithCredentials thêm cột email_verified_at
  controllers/auth.controller.js    ✎ + verifyEmail, resendVerification; register trả 202 + message chung
  routes/auth.routes.js             ✎ + POST /auth/verifyEmail, POST /auth/resendVerification (limiter + validate)
  validations/auth.validation.js    ✎ + verifyEmailSchema, resendVerificationSchema
  middlewares/rateLimiter.js        ✎ + resendVerificationLimiter (IP + email)
  configs/nodemailer.js             ✎ + sendVerifyEmail, + sendAccountExistsEmail
                                       (nếu file vượt ngưỡng thì tách mẫu mail ra constants/mail.js)
  constants/auth.js                 ✎ + VERIFY_TOKEN_TTL_MS
  constants/errors.js               ✎ + EMAIL_NOT_VERIFIED, INVALID_VERIFY_TOKEN, EXPIRED_VERIFY_TOKEN
  docs/swagger/auth.paths.js        ✎ các route mới, register đổi response
ScholarGo-api/tests/contracts/auth.service.contract.test.js   ✎ register (mới / đã tồn tại → cùng kết quả), verifyEmail
                                                           (đúng / sai / hết hạn), login chưa xác minh

ScholarGo-ui/src/
  pages/verifyEmail/                ★ trang mới: index.jsx + components/ hooks/ (đọc ?token=, gọi API, báo kết quả)
  pageLoaders.js, App.jsx, utils/routes.js   ✎ đăng ký route /verifyEmail
  pages/register/                   ✎ đăng ký xong hiện màn "Kiểm tra hộp thư", không chuyển vào app
  pages/login/                      ✎ lỗi EMAIL_NOT_VERIFIED → hiện nút "Gửi lại mail xác minh"
  pages/forgotPassword/             ✎ câu báo chung "Nếu email có tài khoản…"
  services/auth.service.js          ✎ + verifyEmail, resendVerification
```

★ mới · ✎ sửa

## Việc BE

- [ ] Migration chạy lại không lỗi (`IF NOT EXISTS`), có backfill tài khoản cũ.
- [ ] Token xác minh: sinh ngẫu nhiên, lưu **hash** (`tokenService.hashToken`), chỉ dùng một lần.
- [ ] `register`: email mới → tạo user + gửi mail xác minh; email đã có → gửi mail "đã có tài khoản". **Cả hai trả cùng response.**
- [ ] `forgotPassword` / `register`: gửi mail không làm response chậm khác nhau. Cách làm (gửi sau khi trả response, hay thêm độ trễ cố định) chốt lúc code.
- [ ] `login` chặn `EMAIL_NOT_VERIFIED`. `refresh` có cần chặn không thì xem lại khi làm. Tài khoản cũ đã được backfill nên không ảnh hưởng.
- [ ] Contract test như cấu trúc trên.

## Việc FE

- [ ] Trang `/verifyEmail` theo khung `new-page`, đủ 4 trạng thái: đang xác minh, thành công, link hỏng hoặc hết hạn (có nút gửi lại), lỗi mạng (có thử lại).
- [ ] Đăng ký thành công thì hiện màn "Kiểm tra hộp thư", không lưu phiên.
- [ ] Đăng nhập gặp `EMAIL_NOT_VERIFIED` thì hiện nút gửi lại.

## Xong khi

- [ ] Đăng ký email mới → nhận mail → bấm link → đăng nhập được.
- [ ] Đăng ký bằng email đã có → màn hình giống hệt, chủ email nhận mail cảnh báo.
- [ ] Chưa xác minh thì không đăng nhập được. Tài khoản cũ vẫn đăng nhập bình thường.
- [ ] Lint, test, build BE và FE đều qua.
