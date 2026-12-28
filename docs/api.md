> **Lưu ý:** tài liệu này viết khoảng 04–05/2026 (trước đây là `docs/memory*.md`) và có thể lệch với code hiện tại. Khi khác nhau, code là đúng.

# ============================================================
# SCHOLARSGO — API CONTRACTS
# ============================================================
# Last Updated: 13/11/2026

---

## Base URL

| Environment | URL |
|-------------|-----|
| Local backend (with `ScholarGo-api/.env.example`) | `http://localhost:3000/api` |
| Local frontend | `/api` (Vite proxies to `http://localhost:3000`) |
| Deployed frontend | `/api` (Vercel proxies to the configured `BACKEND_URL`) |

---

## Response Format

### Success
```json
{
  "success": true,
  "data": { ... },
  "meta": { "page": 1, "limit": 20, "total": 100 }
}
```

### Error
```json
{
  "success": false,
  "message": "Mô tả lỗi",
  "code": "ACCESS_TOKEN_EXPIRED",
  "errors": [{ "field": "email", "message": "Email không hợp lệ" }]
}
```

---

## Auth

Authentication uses an HttpOnly access cookie (15 minutes, path `/api`) and refresh cookie (7 days, path `/api/auth`). Refresh tokens rotate on use; only their SHA-256 hashes are stored.

### POST /api/auth/register
Tạo tài khoản, **không mở phiên**. Phải bấm link xác minh trong mail rồi mới đăng nhập được (admin được miễn).

Body: `{ "email", "password", "full_name" }`. Email mới hay email đã có tài khoản đều trả **cùng một response** (không lộ email nào đã đăng ký):

```json
{ "success": true, "data": null, "message": "Đã gửi email xác minh. Vui lòng kiểm tra hộp thư để kích hoạt tài khoản." }
```

Mail gửi sau khi trả response: email mới → link `FRONTEND_URL/verifyEmail?token=…` (sống 24 giờ, DB chỉ giữ hash); email đã có nhưng chưa xác minh → link mới (link cũ hết tác dụng); email đã xác minh → mail "đã có tài khoản" kèm link Quên mật khẩu.

### POST /api/auth/verifyEmail
Body `{ "token": "<64 ký tự hex>" }`. Đúng → 200, xóa token (dùng một lần). Lỗi: 400 `INVALID_VERIFY_TOKEN` (sai / đã dùng), 400 `EXPIRED_VERIFY_TOKEN`, 400 `VALIDATION_ERROR` (không phải hex 64). Giới hạn 20 lần / 15 phút / IP.

### POST /api/auth/resendVerification
Body `{ "email" }`. Luôn 200 cùng một câu; chỉ gửi mail khi email có tài khoản, đang hoạt động và chưa xác minh. Giới hạn 3 lần / 15 phút / IP + email.

### GET / POST /api/notifications/unsubscribe?token=…
Link hủy trong mail gợi ý (học bổng mới, mời quay lại; công khai, token `<userId>.<HMAC>`). GET trả trang HTML có nút xác nhận (trình quét link không tắt nhầm); POST chuyển `filter`, `profile`, `interest` đang `instant` sang `bell` và trả trang HTML kết quả; nhắc hạn giữ nguyên. Đường dẫn cũ `/api/digest/unsubscribe` vẫn chạy cho mail đã gửi trước đây. POST cũng là đích của header `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. Token sai → trang báo link không hợp lệ (không lỗi JSON). 20 lần / 15 phút / IP.

### POST /api/auth/google
Đăng nhập bằng Google. Body `{ "credential": "<ID token từ nút Đăng nhập với Google>", "password"?: "<chỉ khi nối lần đầu>" }`. BE kiểm token bằng `google-auth-library` (chữ ký, hạn, `aud` = `GOOGLE_CLIENT_ID`, `email_verified`), rồi mở phiên bằng cookie của app y hệt `/auth/login`; token Google không lưu lại.

- Đã nối Google (`users.google_sub`) → vào tài khoản đó. Chưa nối nhưng có tài khoản cùng email **đã xác minh** → lần đầu phải gửi kèm `password` của tài khoản đó (thiếu → 409 `GOOGLE_LINK_PASSWORD_REQUIRED`, `errors.email`; sai → `INVALID_CREDENTIALS`, đếm vào khóa đăng nhập), đúng thì nối và từ lần sau vào thẳng. Tài khoản cùng email chưa xác minh thì mật khẩu cũ đổi thành ngẫu nhiên và mọi phiên cũ bị đá (chặn người đăng ký trước bằng email của người khác). Chưa có → tạo tài khoản mới, coi như đã xác minh.
- `avatar_url` cập nhật theo ảnh Google ở mỗi lần đăng nhập.
- Lỗi: 401 `GOOGLE_TOKEN_INVALID`, 409 `GOOGLE_ACCOUNT_MISMATCH` (email đã nối tài khoản Google khác), 403 `ACCOUNT_LOCKED`, 503 `GOOGLE_NOT_CONFIGURED` (thiếu `GOOGLE_CLIENT_ID`). Chung giới hạn lượt với `/auth/login`.
- `user.avatar_url` ở mọi response phiên: ảnh tự đặt / ảnh Google; chưa có thì Gravatar theo email (`?d=404`, FE tự hiện chữ cái đầu khi không có ảnh).

### POST /api/auth/login

Tài khoản bị vô hiệu hóa (`is_active = false`): 403 `ACCOUNT_LOCKED`, câu báo liên hệ admin; mọi admin đang hoạt động nhận mail báo (mỗi người dùng tối đa một mail mỗi ngày). Áp dụng cả `/auth/google` và đặt lại mật khẩu. Lượt dọn đêm tự vô hiệu hóa tài khoản đăng ký quá 30 ngày mà không xác minh email.
Body `{ "email", "password" }`. Trả `{ user }` (`id`, `full_name`, `avatar_url`, `role`), phiên đặt bằng cookie httpOnly. Đúng mật khẩu nhưng chưa xác minh email → 403 `EMAIL_NOT_VERIFIED` (FE hiện nút gửi lại); sai mật khẩu vẫn chỉ báo `INVALID_CREDENTIALS`.

### Chưa xác minh email
Mọi route cần đăng nhập và `POST /auth/refresh` trả 403 `EMAIL_NOT_VERIFIED` cho phiên của tài khoản chưa xác minh (vd. phiên mở trước migration 024). FE đưa về `/login?reason=EMAIL_NOT_VERIFIED`.

---

### GET /api/auth/me
Get current user profile (auth required).

**Headers:** Access cookie, or `Authorization: Bearer <accessToken>`.

**Response 200:**
```json
{
  "success": true,
  "data": { "id": "uuid", "full_name": "...", "avatar_url": null, "role": "user" }
}
```

### POST /api/auth/refresh
Does not require the access token. Rotates the refresh cookie and returns the same `{ user }` fields as login.

If another tab has already rotated the same refresh token within the 30-second race window, returns HTTP `409` with code `REFRESH_RACE`. The client waits briefly and retries with the updated cookie.

### POST /api/auth/logout
Revokes the current refresh session when available and clears both new cookies and the legacy `token` cookie.

### GET /api/auth/account
Returns private account fields for the signed-in user: `email`, `phone`, and `date_of_birth`.

### GET /api/auth/sessions and DELETE /api/auth/sessions/:id
List up to three active devices, including `is_current`, or revoke a session owned by the signed-in user. A session belonging to another user returns 404.

### PATCH /api/auth/password
Requires auth. Body `{ current_password, new_password }` (new password 8 to 128 characters). Wrong current password returns 400 `WRONG_CURRENT_PASSWORD`. On success every other session of the user is revoked (`revoked_reason = 'password_changed'`); the current device keeps its session.

### Session check on every request
`auth` / `optionalAuth` look up `user_sessions` (joined with `users`) on each request. A revoked or expired session, or a locked user, returns 401 `SESSION_REVOKED` right away; `role` always comes from the DB, so demoting an admin takes effect on the next request. The same query refreshes `user_sessions.last_used_at` at most once a minute per session.

### Login lockout per email (progressive)
Wrong passwords for a real email are counted in the `users` table (migration `021_loginLockout.sql`), so the count survives a server restart. The in-memory per-IP+email and per-email limiters were removed; `loginIpLimiter` (50 per 15 minutes per IP) stays against spraying many emails from one IP.

| Step | Trigger | Result |
|------|---------|--------|
| Warning | 3 attempts left before a lock | `401 INVALID_CREDENTIALS`, `errors: { attempts_left, will_block, lock_minutes }` |
| Lock 1 | 10 wrong passwords | `429 LOGIN_TEMP_LOCKED` for 10 minutes |
| Lock 2 | 5 more wrong passwords | `429 LOGIN_TEMP_LOCKED` for 20 minutes (doubles each time) |
| Block | 5 more wrong passwords (third lock) | `403 LOGIN_BLOCKED` until the owner resets the password by email |

- `LOGIN_TEMP_LOCKED` carries `errors: { retry_after_seconds }` so the page can show a countdown.
- While locked or blocked, even the **correct** password is rejected (otherwise the lock would be pointless).
- A correct login or a password reset sets the counter, level and block back to zero.
- Emails that do not exist are not counted and always get the plain `INVALID_CREDENTIALS`.
- Trade-off, chosen on purpose: anyone can type wrong passwords for someone else's email and lock them out. Two ways out: the real owner uses "Forgot password" (the reset link goes to the email, so only the owner can use it), or an admin unlocks it.
- **Admin unlock:** `POST /api/users/:id/unlockLogin` on the admin server clears the counter, level, temporary lock and block, and returns the user. `GET /api/users` there includes `login_lock_level`, `login_locked_until`, `login_blocked_at`. On the admin Users page a user who is locked or blocked shows a badge and a key button to unlock. This is separate from the existing Lock/Unlock button, which switches the whole account on or off (`is_active`).

---

## Scholarships

### GET /api/scholarships
List scholarships with filters.

**Query params:**
| Param | Type | Default | Mô tả |
|-------|------|---------|-------|
| page | int | 1 | Trang |
| limit | int | 20 | Số item/trang (max 50) |
| country | string | — | Lọc theo quốc gia; nhận mọi cách viết ("UK", "Anh" → United Kingdom) |
| scope | string | — | `domestic` (Việt Nam, không phân biệt cách viết / hoa thường) hoặc `international` (du học) |
| degree | string | — | Bachelor, Master, PhD (gồm cả học bổng `Any`), Any (= không giới hạn bậc) |
| field | string | — | Ngành học |
| language | string | — | Ngôn ngữ giảng dạy |
| min_gpa | number | — | GPA tối thiểu |
| min_ielts | number | — | IELTS tối thiểu |
| deadline_from | date | — | Hạn nộp từ ngày (ISO, đổi sang ngày giờ VN) |
| deadline_to | date | — | Hạn nộp đến ngày (ISO, đổi sang ngày giờ VN) |
| amount_min | number | — | Học bổng tối thiểu (USD) |
| coverage | string | — | Full, Partial, Tuition, Stipend, Accommodation |
| featured | boolean | — | Chỉ học bổng nổi bật |
| search | string | — | Tìm kiếm theo title/provider |
| personalized | boolean | — | `true` (trang Khám phá, **bắt buộc đăng nhập**, thiếu / hết hạn token → 401): tối đa 10 học bổng hợp nhất (cùng cách chấm với `GET /api/forYou`) đứng đầu, hết mới tới danh sách thường, không lặp lại ở trang sau. `meta` thêm `expiring_saved`: số học bổng đã lưu còn 0–7 ngày |

**Response 200:**
```json
{
  "success": true,
  "data": [
    { "id": "uuid", "title": "...", "country": "...", "deadline": "...", "amount": 10000 }
  ],
  "meta": { "page": 1, "limit": 20, "total": 500, "totalPages": 25 }
}
```

Chỉ trả học bổng đang mở: `is_active = true` và hạn NULL hoặc ngày hạn >= hôm nay giờ VN (hạn `2026-12-10` còn hiện tới 23:59 ngày 10/12 giờ VN). `deadline` là ngày VN dạng `"2026-12-10T00:00:00"` (không múi giờ).

---

### GET /api/scholarships/:id
Get scholarship detail.

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "...",
    "provider": "...",
    "country": "...",
    "degree": "...",
    "amount": 10000,
    "deadline": "2026-06-01T00:00:00Z",
    "eligibility": "...",
    "requirements": "...",
    "benefits": "...",
    "application_url": "https://...",
    "is_saved": false
  }
}
```

---

### GET /api/scholarships/:id/similar
Học bổng gần nội dung nhất (công khai, tối đa 6, không gồm chính nó). `:id` là UUID.

- `data`: mảng thẻ học bổng (cùng cột với `GET /api/scholarships`), đúng thứ tự giống nhất trước. `meta.source`: `ai` (dịch vụ `/v1/similar`) hoặc `rules` (AI lỗi: cùng nước / bậc học / ngành).
- Kết quả AI giữ trong bộ nhớ server 1 giờ theo id. Giới hạn 30 lần / phút / IP → 429.
- Lỗi: 400 `VALIDATION_ERROR`, 404 `SCHOLARSHIP_NOT_FOUND` (không có, đã tắt hoặc hết hạn).

---

### GET /api/scholarships/:id/eligibility
Xét hồ sơ người đang đăng nhập với 5 điều kiện cứng của học bổng (auth required). `:id` là UUID (slug → 400).

**Response 200:**
```json
{
  "success": true,
  "data": {
    "overall": "ineligible",
    "checks": [
      { "criterion": "degree", "status": "pass", "need": "Thạc sĩ", "have": "Thạc sĩ" },
      { "criterion": "gpa", "status": "fail", "need": "3.5/4", "have": "3.4/4" },
      { "criterion": "ielts", "status": "pass", "need": "6.5", "have": "7.0 (quy đổi từ TOEFL iBT 100)" },
      { "criterion": "nationality", "status": "unknown", "need": null, "have": "VN" },
      { "criterion": "maxAge", "status": "unknown", "need": "tối đa 35 tuổi", "have": null }
    ]
  }
}
```

- `status`: `pass` | `fail` | `unknown`. `overall`: `ineligible` nếu có `fail`; `unknown` nếu không có `fail` nhưng có `unknown`; còn lại `eligible`.
- `need: null` = học bổng không ghi yêu cầu; `have: null` = hồ sơ chưa có giá trị.
- `degree`: bậc học (kể cả "Mọi bậc học") chỉ được kết luận `pass` / `fail` khi `degree_source` thuộc nguồn tin cậy; nguồn khác trả `unknown`, `need` kèm "(chưa chắc, xem bài gốc)".
- `ielts`: điểm cao nhất từ `certificates` và `english_level`. Chỉ quy đổi tên chứng chỉ khớp chính xác (IELTS / IELTS Academic, TOEFL / TOEFL iBT, TOEIC / TOEIC L&R / TOEIC Listening & Reading); TOEIC Speaking, TOEFL ITP… và TOEFL ≤ 6 (có thể là thang 1–6) không quy đổi.
- `nationality`: `need` là các mã ISO nối bằng `", "`, `have` là mã ISO; FE tự hiện tên nước.
- Lỗi: 400 `VALIDATION_ERROR` (id không phải UUID), 401, 404 `SCHOLARSHIP_NOT_FOUND` (không có, đã tắt hoặc đã hết hạn).
- Quốc tịch / tuổi tối đa của học bổng (`eligible_nationalities`, `max_age`): admin nhập qua `POST` / `PATCH /api/scholarships` của `admin/be`; bộ kéo học bổng chỉ điền khi bài ghi rõ bằng nhãn (học bổng thêm từ lượt kéo sau B15), còn lại để trống là "Chưa rõ". Mã quốc tịch phải có trong ISO 3166-1 alpha-2 (`UK` tự đổi thành `GB`), sai → 400. `PUT /api/profile` nhận `nationality: null`, `birth_year: null` để xóa giá trị.
- Thay đổi có chủ ý của phần này: C26–C28 trong `docs/intentionalChanges.md`.

---

## Profile

### GET /api/profile
Get current user's profile (auth required).

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "user_id": "uuid",
    "bio": "...",
    "gpa": 3.5,
    "english_level": "IELTS 7.0",
    "target_country": "UK",
    "target_major": "Computer Science",
    "documents": [...]
  }
}
```

---

### PUT /api/profile
Update profile (auth required).

**Body:** (partial update)
```json
{
  "gpa": 3.6,
  "target_country": "Australia",
  "english_level": "IELTS 7.5",
  "certificates": [{ "type": "TOEIC", "score": 800 }, { "type": "CEFR", "level": "B2" }]
}
```

- `gpa`, `target_degree`, `nationality`, `birth_year` nhận `null` để xóa giá trị (không đổi thành 0 / chuỗi rỗng).
- `ai_consent` (boolean, mặc định `false`): đồng ý gửi hồ sơ sang dịch vụ AI. Chưa bật thì `/recommend` chấm theo luật và không có thông báo mức 2. Chỉ nhận `true` / `false`, chuỗi → 400. Cần migration 025.
- Kênh nhận thông báo không nằm ở đây nữa (migration 033 bỏ `match_alerts`, `email_digest`): xem `GET / PUT /api/notifications/preferences`.
- `certificates` (tối đa 10): mỗi mục có `score` hoặc `level`. Điểm theo thang của loại: IELTS 0–9 (bắt buộc có điểm), TOEFL 0–120, TOEIC 0–990, GMAT 0–805, GRE 0–340, SAT 0–1600, loại khác 0–120; ngoài thang → 400.

---

## Documents

### GET /api/documents
List user's documents (auth required).

**Response 200:**
```json
{
  "success": true,
  "data": [
    { "id": "uuid", "type": "cv", "file_name": "my_cv.pdf", "file_url": "...", "created_at": "..." }
  ]
}
```

`file_url` là link ký có hạn 1 giờ (bucket private), tải lại danh sách để có link mới. `null` khi file không còn trên Storage.

---

### POST /api/documents/upload
Upload a document (auth required).

**Body:** `multipart/form-data`
| Field | Type | Required | Mô tả |
|-------|------|----------|-------|
| file | File | Yes | File cần upload |
| type | string | Yes | cv, sop, transcript, recommendation_letter, other |

Loại nội dung kiểm bằng byte đầu file: `transcript`, `recommendation_letter` chỉ PDF; `cv`, `sop` PDF / DOC / DOCX; `other` thêm PNG, JPEG. Sai → 400 `UPLOAD_INVALID`.

**Response 201:**
```json
{
  "success": true,
  "data": { "id": "uuid", "type": "cv", "file_name": "...", "file_url": "..." }
}
```

---

### DELETE /api/documents/:id
Delete a document (auth required).

---

## Applications

### GET /api/applications
List user's applications (auth required).

**Query params:** `page`, `limit`, `status`

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "scholarship_id": "uuid",
      "scholarship": { "title": "...", "country": "..." },
      "status": "submitted",
      "applied_at": "2026-04-01T00:00:00Z",
      "checklist": [...]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 5 }
}
```

---

### POST /api/applications
Create new application (auth required).

**Body:**
```json
{
  "scholarship_id": "uuid",
  "checklist": [{ "item": "CV", "done": false }, { "item": "SOP", "done": false }],
  "notes": "Ghi chú..."
}
```

---

### PATCH /api/applications/:id
Update application (auth required).

**Body:** (partial)
```json
{
  "status": "submitted",
  "checklist": [{ "item": "CV", "done": true }],
  "notes": "..."
}
```

---

### DELETE /api/applications/:id
Delete application (auth required).

---

## Applications (VÙNG 2 — Controller → Service → Repository → DB)

Kiến trúc 4 tầng: `Controller → Service → Repository → DB`

Base URL: `/api/v2/applications` (chạy song song với VÙNG 1 tại `/api/applications`)

### GET /api/v2/applications
List user's applications (auth required).

**Query params:**
| Param | Type | Default | Mô tả |
|-------|------|---------|-------|
| page | int | 1 | Trang |
| limit | int | 20 | Số item/trang (max 50) |
| status | string | — | draft, submitted, under_review, interview, accepted, rejected, withdrawn |

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "status": "submitted",
      "applied_at": "2026-04-01T00:00:00Z",
      "notes": "...",
      "checklist": [...],
      "documents_used": [],
      "result": null,
      "created_at": "...",
      "updated_at": "...",
      "scholarship": {
        "id": "uuid",
        "title": "...",
        "country": "UK",
        "deadline": "2026-06-01T00:00:00Z",
        "amount": 10000,
        "image_url": "..."
      }
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 5 }
}
```

---

### POST /api/v2/applications
Create new application (auth required). Mặc định status = 'draft'. Học bổng đã tắt, không có hoặc đã quá ngày hạn giờ VN → 400 `SCHOLARSHIP_CLOSED`.

**Body:**
```json
{
  "scholarship_id": "uuid",
  "checklist": [{ "item": "CV", "done": false }],
  "notes": "Ghi chú..."
}
```

**Response 201:**
```json
{
  "success": true,
  "data": { "id": "uuid", "status": "draft", "scholarship": {...} },
  "message": "Đơn ứng tuyển đã được tạo thành công."
}
```

**Errors:**
| Code | HTTP | Mô tả |
|------|------|--------|
| SCHOLARSHIP_NOT_FOUND | 404 | Học bổng không tồn tại |
| APPLICATION_ALREADY_EXISTS | 409 | Đã ứng tuyển học bổng này rồi |

---

### GET /api/v2/applications/:id
Get application detail (auth required, user must own the application).

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "draft",
    "notes": "...",
    "checklist": [...],
    "scholarship": { "id": "uuid", "title": "...", "country": "...", "deadline": "...", "amount": 10000, "image_url": "..." }
  }
}
```

---

### PATCH /api/v2/applications/:id
Update application (auth required).

**Body:** (partial)
```json
{
  "status": "submitted",
  "checklist": [{ "item": "CV", "done": true }],
  "notes": "..."
}
```

**Errors:**
| Code | HTTP | Mô tả |
|------|------|--------|
| NOT_FOUND | 404 | Đơn không tồn tại hoặc không thuộc user |
| INVALID_STATUS | 400 | Status truyền không nằm trong enum cho phép |
| INVALID_STATUS_TRANSITION | 400 | Chuyển trạng thái không hợp lệ (VD: accepted → draft) |

**Status Flow hợp lệ:**
```
draft → submitted | withdrawn
submitted → under_review | rejected | withdrawn
under_review → interview | rejected | withdrawn
interview → accepted | rejected | withdrawn
accepted → (terminal)
rejected → (terminal)
withdrawn → (terminal)
```

---

### DELETE /api/v2/applications/:id
Delete application (auth required, must include user_id in WHERE clause).

**Response 200:**
```json
{
  "success": true,
  "data": null,
  "message": "Đơn ứng tuyển đã được xóa thành công."
}
```

**Errors:**
| Code | HTTP | Mô tả |
|------|------|--------|
| NOT_FOUND | 404 | Đơn không tồn tại hoặc không thuộc user |
| CANNOT_DELETE_SUBMITTED | 400 | Không thể xóa đơn đã nộp hoặc đang review |

---

## Saved Scholarships

### GET /api/saved
List saved scholarships (auth required).

**Response 200:**
```json
{
  "success": true,
  "data": [{ "id": "uuid", "scholarship": {...}, "note": "...", "created_at": "..." }]
}
```

---

### POST /api/saved/:scholarshipId
Save a scholarship (auth required).

**Body:** `{ "note": "Ưu tiên cao" }`

---

### DELETE /api/saved/:scholarshipId
Unsave a scholarship (auth required).

---

## Notifications (chuông trên header)

Server tự tạo **nhắc hạn nộp** ở hai mốc 7 ngày và 1 ngày cho học bổng đã lưu và đơn còn nháp: job kiểm tra 2:00 mỗi ngày (GMT+7), mail gửi lúc 8:00, lưu học bổng / tạo đơn ghi chuông ngay, và `GET` ghi bù mốc còn thiếu (không tạo trùng). Mốc tính theo **ngày hạn hiện tại**: admin dời hạn hoặc học bổng gia hạn sang đợt mới thì nhắc lại từ đầu, mốc của hạn cũ không hiện. Cần đăng nhập.

### GET /api/notifications

Query: `limit` (1–50, mặc định 30). Mỗi học bổng chỉ trả thông báo mới nhất; nhắc hạn tính lại theo trạng thái hiện tại: chỉ hiện khi người dùng còn lưu học bổng hoặc còn đơn nháp; đơn đã nộp (mọi trạng thái khác `draft`) thì thôi nhắc dù vẫn lưu; bỏ lưu / xóa nháp thì ẩn ngay.

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "type": "deadline",
      "milestone": 7,
      "days_left": 5,
      "application_id": "uuid | null",
      "alert": { "id": "uuid", "filters": { "country": "Japan" } },
      "read_at": null,
      "created_at": "2026-11-10T00:00:00Z",
      "scholarship": { "id": "uuid", "slug": "chevening-scholarship", "title": "Chevening Scholarship", "provider": "…", "deadline": "2026-11-15T00:00:00" }
    }
  ],
  "meta": { "unread": 1 }
}
```

`type`: `deadline` (nhắc hạn) hoặc `new_match` (học bổng mới khớp theo dõi). Hai loại được lấy riêng rồi trộn theo thời gian mới nhất: `deadline` theo `limit`, `new_match` tối đa 50 trong 30 ngày gần nhất, nên học bổng mới về nhiều không đẩy nhắc hạn ra ngoài. `new_match` không cần hạn nộp; ẩn khi học bổng quá hạn hoặc `is_active = false`. `alert` = `{ "id", "filters" }` của theo dõi đã tạo thông báo, `null` nếu là nhắc hạn hoặc theo dõi đã bị xóa.

`new_match` có thêm `match_level`: `1` = khớp theo dõi (bộ lọc), `2` = hợp hồ sơ (AI chấm, cần kênh `profile` khác `off` và `ai_consent`), `3` = mời quay lại (gửi khi vắng 3 ngày, khớp ít nhất 3/5 thói quen và 2/5 hồ sơ); `match_reasons` là mảng câu lý do của mức 2, 3 (FE hiện như chữ thường, không render HTML), `null` ở mức 1 và nhắc hạn; `match_score` là điểm AI ở mức 2, tỷ lệ tiêu chí khớp (0–1) ở mức 3; `opened_at` là lúc người dùng bấm mở. Một học bổng chỉ báo một lần, theo mức nhỏ nhất. Mức 1 và 2 cộng lại tối đa 10 thông báo / tuần / người (riêng mức 2 tối đa 5); mức 3 tối đa 3 học bổng mỗi lần, nhiều nhất một lần / tuần. Thông báo đã bấm "Không quan tâm" không trả về. Loại nào người dùng đặt kênh `off` thì không tạo (nhắc hạn `off` thì chuông không hiện nhắc hạn).

Cả luồng: `docs/notifications/spec.md` (kỹ thuật) · `docs/notifications/overview.md` (đọc nhanh).

`application_id` lấy theo trạng thái hiện tại: có đơn nháp → id đơn (FE mở `/applications/:id`, kể cả khi lưu trước rồi mới tạo nháp); `null` → nhắc học bổng đã lưu (FE mở trang học bổng).

### GET /api/channels/user

Vé nghe kênh Realtime **riêng tư** của người đang đăng nhập (`docs/realtimeChannels/plan.md`): `{ "topic": "user:<uuid>", "token": "<JWT ES256>", "expires_at": "<ISO>" }`. Vé sống 15 phút, FE `realtime.setAuth(token)` rồi mở kênh `private: true`, xin vé mới trước `expires_at`. Cần `auth` nên phiên bị thu hồi thì 401 `SESSION_REVOKED`. 404 `CHANNEL_NOT_FOUND` khi chưa có kênh hoặc BE chưa cấu hình `REALTIME_SIGNING_PRIVATE_KEY`; khi đó FE chỉ dùng tự làm mới 5 phút. Đã thay `GET /api/notifications/channel` (bỏ).

Khi có thông báo mới, DB phát Broadcast event `notification` lên kênh này (migration `010_realtimeSignals.sql`, kênh private từ `022_realtimePrivateChannels.sql`). Tín hiệu không mang dữ liệu: FE nhận xong gọi lại `GET /api/notifications`.

Trang chủ nghe kênh công khai `scholarships`, event `inserted`, payload `{ "count": <số học bổng mới đang mở> }`, phát mỗi câu INSERT vào `scholarships` (ingestion).

### PATCH /api/notifications/:id/read

Đánh dấu một thông báo đã đọc. 404 nếu thông báo không thuộc người dùng. FE chuông dùng `POST /:id/open` thay cho route này.

### POST /api/notifications/:id/open

Người dùng bấm vào thông báo: đánh dấu đã đọc (nếu chưa) và ghi `opened_at` lần mở đầu tiên (admin xem tỉ lệ mở từng mức). Trả `{ "id" }`. 404 nếu không thuộc người dùng.

### POST /api/notifications/:id/dismiss

"Không quan tâm": ghi `dismissed_at` (ẩn khỏi chuông, thành điểm âm cho bộ chấm thói quen mức 3). Chỉ cho `new_match` mức 2, 3; mức 1 / nhắc hạn → 400 `NOTIFICATION_NOT_DISMISSIBLE`. 404 nếu không thuộc người dùng.

### GET /api/notifications/preferences

Kênh nhận của 4 loại: `{ "deadline", "filter", "profile", "interest", "ai_consent" }`, mỗi loại một trong `instant` (mail + chuông) · `bell` (chỉ chuông) · `off` (không tạo). Chưa đổi lần nào thì là mặc định: `deadline: instant`, `filter: instant`, `profile: off`, `interest: instant`.

### PUT /api/notifications/preferences

Body đổi một phần, ít nhất một loại: `{ "profile": "bell" }`. Giá trị ngoài 3 kênh hoặc khóa lạ → 400 `VALIDATION_ERROR`. Bật `profile` khác `off` khi `ai_consent = false` → 409 `NOTIFICATION_AI_CONSENT_REQUIRED`. Trả cả bộ như GET. Link hủy trong mail gợi ý chuyển `filter`, `profile`, `interest` đang `instant` sang `bell`.

### PATCH /api/notifications/readAll

Đánh dấu tất cả đã đọc. Trả `{ "updated": <số thông báo> }`.

---

## Alerts (theo dõi bộ lọc)

Người dùng lưu một bộ lọc; khi có học bổng **mới** khớp (kể cả admin thêm tay) server ghi thông báo `new_match` vào chuông. Cần đăng nhập, mọi thao tác chỉ trên theo dõi của chính mình (của người khác hoặc không có → 404 `ALERT_NOT_FOUND`).

**Tiêu chí (9):** `search`, `country`, `degree`, `language`, `coverage`, `field`, `min_gpa`, `min_ielts`, `amount_min` (cùng luật từng trường với `GET /api/scholarships`). Cần ít nhất 1; chuỗi trắng và số 0 không tính; khóa lạ bị bỏ; chữ tối đa 100 ký tự, không ký tự điều khiển, phải có chữ hoặc số (`"%"` bị từ chối); boolean / mảng / object / null → 400.

### GET /api/alerts

`data`: mảng `{ id, filters, enabled, created_at }`, tạo sớm trước.

### POST /api/alerts

Body `{ "filters": { "country": "Japan", "degree": "Master" } }` → 201 trả theo dõi vừa tạo, kèm `replaced`: đã đủ giới hạn người dùng chọn (`profiles.alert_limit`: 1 / 3 / 5, mặc định 5; theo dõi đang tắt vẫn tính) thì theo dõi cũ nhất bị xóa để nhường chỗ, `replaced` là mảng `{ id, filters }` các theo dõi đã xóa; chưa đủ thì `[]`.

| Status | `error` | Khi |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Không có tiêu chí hợp lệ |
| 409 | `ALERT_ALREADY_EXISTS` | Đã theo dõi đúng bộ lọc này (khác thứ tự khóa vẫn là trùng), kể cả khi đã đủ 5 |
| 409 | `ALERT_LIMIT_REACHED` | Hiếm: request khác chen vào đúng lúc thay theo dõi cũ nhất, DB (trigger migration 017) chặn quá 5 |

### PUT /api/alerts/limit

Body `{ "limit": 1 | 3 | 5 }` (số, không nhận chuỗi) → 200 `{ limit, removed }`. Lưu vào `profiles.alert_limit` (migration 032). Đang theo dõi nhiều hơn `limit` thì xóa ngay các theo dõi cũ nhất cho vừa, `removed` là mảng `{ id, filters }` đã xóa. `GET /api/profile` trả `alert_limit` để FE hiện "2/3".

### PATCH /api/alerts/:id

Body `{ "enabled": true | false }`. Bật lại dời mốc `enabled_at` tới hiện tại: học bổng thêm lúc đang tắt không báo bù.

### DELETE /api/alerts/:id

Xóa theo dõi; thông báo đã tạo còn trong chuông (chỉ mất `alert`).

**Quy tắc báo:** mỗi học bổng báo 1 lần cho mỗi người (khớp nhiều theo dõi thì tính cho theo dõi tạo sớm nhất); tối đa 10 thông báo mỗi người mỗi **tuần** (từ 0h thứ Hai giờ VN), phần dư bỏ. Job chạy 8:00 sáng Chủ nhật; kéo học bổng xong không báo ngay.

---

## Cá nhân hóa danh sách học bổng (12/2026)

Trang Khám phá (đã đăng nhập) đặt tối đa 10 học bổng hợp người dùng nhất lên đầu trang 1, thẻ y như thẻ thường (kiểu YouTube, không có tiêu đề "Dành cho bạn"). Cần migration `029_personalization.sql`.

### POST /api/profile/cv
Tải CV (.pdf / .docx, ≤ 5MB, field `file`), auth. AI (Gemini) đọc rồi **ghi thẳng vào hồ sơ**, không còn bước xác nhận bản nháp. Trường AI không đọc được giữ giá trị cũ; `cv_fields`, `cv_skills` luôn ghi đè theo CV mới nhất, `cv_updated_at` = lúc đọc. File CV được lưu vào tài liệu loại `cv` và trả về ở `document` (cùng khuôn `POST /documents/upload`; `null` khi đọc được nhưng lưu file lỗi) để đơn ứng tuyển gắn lại. File không phải CV → 400 `CV_NOT_CV`, hồ sơ giữ nguyên, không lưu file. Gemini quá tải (503) được thử lại tối đa 2 lần; lỗi 5xx không trừ lượt đọc trong ngày. Môi trường khác production in log `[CV] Gemini trả về (gốc)` và `[CV] Sau kiểm tra, ghi vào hồ sơ` ở terminal backend để kiểm AI trích đúng chưa.

```json
{
  "success": true,
  "message": "Đã đọc CV và cập nhật hồ sơ",
  "data": {
    "profile": { "gpa": 3.4, "major": "Computer Science", "cv_fields": ["Computer Science"], "cv_skills": ["Python"], "cv_updated_at": "...", "...": "..." },
    "extracted": { "gpa": 3.4, "certificates": [{ "type": "IELTS", "score": 7 }], "major": "Computer Science", "fields": ["Computer Science"], "skills": ["Python"] },
    "document": { "id": "uuid", "type": "cv", "file_name": "my_cv.pdf", "file_url": "..." }
  }
}
```

### POST /api/interactions/views
Ghi một lượt mở trang chi tiết, auth. Body `{ "scholarship_id": "uuid" }`. Mỗi người mỗi học bổng mỗi ngày (giờ VN) tính một lượt. Học bổng không còn mở → 404 `SCHOLARSHIP_NOT_FOUND`. Trả `{ success: true, data: null }`.

### GET /api/forYou
> Trang Khám phá không gọi API này nữa mà dùng `GET /api/scholarships?personalized=true` (gộp hai lượt gọi làm một).

Học bổng hợp người dùng nhất, auth. Query: `limit` (mặc định 10, tối đa 20) + **cùng bộ lọc với `GET /api/scholarships`** (`search`, `country`, `scope`, `degree`, `coverage`…, không có `page`): đang lọc gì thì xếp trong kết quả lọc đó.

- **Loại:** học bổng trượt điều kiện cứng (cùng luật `eligibilityService` với `/recommend`), học bổng đã lưu hoặc đã tạo đơn.
- **Điểm nền:** có CV → 70% CV (`cv_fields` so với ngành, `cv_skills` so với tên + ngành + tóm tắt) + 30% hồ sơ khai tay (nước, ngành, bậc muốn học); không có CV → hồ sơ khai tay.
- **So ngành ba mức** (`utils/recommend/fieldMatch.js`, bảng ngành ở `constants/fieldTaxonomy.js`; dùng chung với `/recommend` và mail mời quay lại): đúng ngành 1 · ngành gần 0.7 (Software Engineering với Computer Science) · khối rộng 0.5 (học bổng ghi "STEM", "Technology") · khác ngành 0. `cv_fields` từ mục thứ hai là ngành gần nên tối đa 0.7.
- **Điểm click** (30 ngày, cũ mới ngang nhau): xem 1 · lưu 3 · tạo đơn 5, gom theo 4 nhóm nước (`country`), tiền (`coverage`), trường (`university`, trống thì `provider`), điều kiện (`degree` + `field_of_study`). Trọng số mặc định 0.35 / 0.25 / 0.2 / 0.2, nhóm click dồn vào một giá trị thì nặng lên.
- **Trộn:** click chiếm tối đa 60%, tăng dần tới đủ 10 điểm click. Hằng số ở `constants/forYou.js`.
- Không có tín hiệu nào (hồ sơ trống, chưa click) → `data: []`.

```json
{
  "success": true,
  "data": [{ "id": "uuid", "slug": "...", "title": "...", "country": "Japan", "is_saved": false, "score": 0.76, "reason": "Hợp lĩnh vực Computer Science trong CV của bạn" }],
  "meta": { "has_cv": true, "total": 10 }
}
```

Job `scholarshipViewCleanupJob` xóa lượt xem cũ hơn 30 ngày lúc 3:30 mỗi ngày.

---

## AI Recommender (P1)

### POST /api/recommend
Get scholarship recommendations based on user profile (auth required).

**Body:**
```json
{
  "top_n": 10
}
```

**Response 200:**
```json
{
  "success": true,
  "data": [
    { "scholarship": {...}, "match_score": 0.92, "reasons": ["GPA phù hợp", "Ngành Computer Science"], "match_source": "ai" }
  ],
  "meta": { "source": "ai" }
}
```

- Học bổng có tiêu chí "Thiếu" ở `GET /scholarships/:id/eligibility` (quốc tịch sai, quá tuổi…) không được gợi ý; "Chưa rõ" vẫn giữ.
- `meta.source` / `match_source`: `ai` khi dịch vụ `/v1/rank` chấm 200 ứng viên đầu theo luật (lý do do AI viết); `rules` khi AI tắt, quá giờ hoặc lỗi (chấm theo luật như trước). Người dùng không thấy lỗi AI.

---

## Trợ lý AI (`/api/chatAi`)

Trang `/chat`. Mọi route cần đăng nhập, chỉ thấy hội thoại của chính mình (của người khác hoặc không có → 404 `CONVERSATION_NOT_FOUND`). Cần migration `027_chatAi.sql`, `028_chatAiClientMessageId.sql`.

Chatbot AI chạy ở dịch vụ riêng (`chatbot/`), Express gọi qua `CHATBOT_URL` và ký bằng `CHATBOT_KEY`. Thiếu một trong hai biến, dịch vụ tắt, hoặc người dùng chưa đồng ý thì câu hỏi vẫn được trả lời ở **chế độ cơ bản** (tra cứu theo luật, không gọi model, không gửi câu hỏi ra ngoài). Hội thoại gắn với một học bổng thì chế độ cơ bản trả lời về đúng học bổng đó: hạn nộp, giá trị, mức tài trợ, yêu cầu và link trang chi tiết, mục không có dữ liệu ghi "Chưa rõ"; học bổng đã hết hạn thì nói rõ, không đưa học bổng khác thay vào.

### GET /api/chatAi/status
`data`: `{ "online": true, "queueLength": 0, "consent": { "chat": true, "shareQuestions": false, "version": "2026-12-22", "consentedAt": "..." } }`. `online` lấy từ `/health` của chatbot, cache 60 giây; chatbot vừa trả lời một lượt hỏi thì API bỏ bản nhớ "đang tắt", lần hỏi trạng thái kế tiếp gọi lại `/health`. `consent.chat` là `false` khi chưa đồng ý hoặc đã đồng ý bản nội dung cũ.

### PUT /api/chatAi/consent
Body `{ "chat": true | false, "shareQuestions": true | false }` → 200 trả `consent` như trên. `chat: false` là rút lại đồng ý, kéo theo `shareQuestions: false`.

### GET /api/chatAi/conversations
`data`: tối đa 50 hội thoại `{ id, title, scholarship_id, created_at, updated_at }`, mới cập nhật trước.

### GET /api/chatAi/conversations/:id
`data`: hội thoại kèm `messages`, tối đa 200 tin gần nhất, cũ trước: `{ id, client_message_id, role, content, sources, mode, incomplete, created_at }`.

### DELETE /api/chatAi/conversations/:id
Xóa hẳn hội thoại và mọi tin nhắn. Trả `{ success: true, data: null }`.

### POST /api/chatAi/messages
Body `{ "message": "1–2000 ký tự", "conversationId": "uuid | null", "scholarshipId": "uuid | null", "clientMessageId": "uuid | null" }`. Không có `conversationId` thì tạo hội thoại mới, `scholarshipId` gắn hội thoại đó với một học bổng. `clientMessageId` do FE tạo và giữ nguyên khi bấm "Thử lại" để câu hỏi không bị lưu hai lần.

Trả **Server-Sent Events** (`text/event-stream`), mẫu ở `contracts/chat/sse.*.txt`:

| Sự kiện | `data` |
|---|---|
| `mode` | `"ai"`, hoặc `{ "mode": "basic", "reason" }` với `reason`: `noConsent` (chưa đồng ý, trợ lý đang chạy), `offline` (trợ lý tắt, dù đã đồng ý hay chưa), `busy`, `dailyLimit` (60 lượt AI / 24 giờ / người) |
| `queue` | `{ "position": 1 }` khi phải chờ |
| `step` | `"understand"`, `"retrieve"`, `"rerank"`, `"generate"` |
| `token` | một đoạn chữ của câu trả lời |
| `sources` | thẻ nguồn `{ n, title, url, updatedAt, kind, scholarshipId, officialUrl?, deadlineState?, deadlines?, checkedAt? }`, tối đa 10; `scholarshipId` là UUID hoặc `null`. Chế độ cơ bản chỉ có sự kiện này khi hội thoại gắn với một học bổng (đúng một thẻ) |
| `metrics` | số đo của lượt, mẫu `contracts/chat/turnMetricsPage.json`, không lưu DB |
| `error` | `{ code, message }` khi hỏng giữa chừng, phần đã trả lời vẫn được giữ |
| `done` | luôn là sự kiện cuối: `{ conversationId, intent, messageId }` |

Lỗi trước khi mở luồng trả JSON như mọi route:

| Status | `error` | Khi |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Tin rỗng, quá 2000 ký tự, id không phải UUID |
| 404 | `CONVERSATION_NOT_FOUND`, `SCHOLARSHIP_NOT_FOUND` | Không có, hoặc hội thoại của người khác |
| 429 | `CHAT_TURN_IN_PROGRESS` | Câu hỏi trước của người này chưa trả lời xong |
| 429 | `TOO_MANY_REQUESTS` | Quá 10 tin / phút / người |

---

## Route nội bộ cho chatbot (`/api/internal`)

Chỉ dịch vụ `chatbot/` gọi. Header `x-internal-key` phải khớp `INTERNAL_KEY` (từ 32 ký tự, khác `CHATBOT_KEY`); sai, thiếu hoặc chưa đặt biến → 401 `INTERNAL_KEY_INVALID`.

### GET /api/internal/scholarships/changes
Học bổng đổi sau một mốc, gồm cả học bổng đã tắt (`is_active: false`) để chatbot gỡ khỏi chỉ mục; học bổng bị xóa hẳn thì không báo. Chỉ có cột công khai, không có dữ liệu người dùng.

| Query | Quy ước |
|---|---|
| `since` | Thời điểm ISO 8601 có múi giờ; bỏ trống = lấy từ đầu |
| `afterId` | UUID, chỉ đi kèm `since` |
| `limit` | 1–1000, mặc định 500 |

`data`: `{ "items": [...], "next": { "since", "afterId" } }`; `next` là `null` khi đã hết, ngược lại truyền nguyên cho trang sau. Mỗi item cùng dạng một dòng của `ScholarGo-api/scripts/exportScholarships.js`.

---

## HTTP Status Codes

| Code | Mô tả |
|------|-------|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request (validation error) |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict (refresh rotation race or duplicate resource) |
| 422 | Unprocessable Entity |
| 429 | Too Many Requests (rate limit) |
| 500 | Server Error |

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| POST /api/auth/login | 50 req / 15 phút / IP (production), cộng khóa tăng dần theo email, xem "Login lockout per email" |
| POST /api/auth/register | 10 req / giờ / IP (production) |
| POST /api/chatAi/messages | 10 req / phút / người dùng; thêm trần 60 lượt AI / 24 giờ, hết thì trả lời ở chế độ cơ bản |
| All other endpoints | 100 req / phút / user |

---

## Endpoint Status

| Method | Path | Status | Notes |
|--------|------|--------|-------|
| POST | /api/auth/register | ✅ Implemented | Cookie access 15 phút + refresh 7 ngày; tối đa 3 thiết bị |
| POST | /api/auth/login | ✅ Implemented | Chặn tài khoản bị khóa; trả dữ liệu user tối thiểu |
| GET | /api/auth/me | ✅ Implemented | Trả id, tên, ảnh và role |
| POST | /api/auth/logout | ✅ Implemented | Thu hồi phiên refresh và xóa cookie |
| POST | /api/auth/refresh | ✅ Implemented | Xoay refresh token, không cần access auth |
| GET | /api/auth/account | ✅ Implemented | Trả email, số điện thoại, ngày sinh |
| GET | /api/auth/sessions | ✅ Implemented | Tối đa 3 thiết bị đang hoạt động |
| DELETE | /api/auth/sessions/:id | ✅ Implemented | Chỉ thu hồi phiên của user hiện tại |
| PATCH | /api/auth/password | ✅ Implemented | Đổi mật khẩu, đá các thiết bị khác |
| GET | /api/scholarships | ✅ Implemented | Filters: country, degree, min_gpa, search, language, coverage, featured... Pagination. Raw SQL. |
| GET | /api/scholarships/:id | ✅ Implemented | Detail. is_active + ngày hạn >= hôm nay giờ VN. |
| GET | /api/scholarships/:id/eligibility | ✅ Implemented (AI gợi ý Phần 2) | Auth. Xét bậc học, GPA, IELTS, quốc tịch, tuổi: pass / fail / unknown |
| GET | /api/scholarships/featured | ✅ Implemented | Top 6 featured scholarships |
| GET | /api/scholarships/countries | ✅ Implemented | Distinct country list. `Cache-Control: public, max-age=3600` |
| GET | /api/profile | ✅ Implemented | UPSERT: INSERT ON CONFLICT DO UPDATE. Raw SQL, < 100ms. |
| PUT | /api/profile | ✅ Implemented | Validation GPA 0-4.0, degree Bachelor/Master/PhD. Zod validation. |
| GET | /api/documents | ✅ Implemented | Raw SQL: SELECT * FROM documents WHERE user_id = $1 |
| POST | /api/documents/upload | ✅ Implemented | Supabase Storage + memoryStorage. Rollback nếu DB insert thất bại. Validate MIME/extension theo type. |
| DELETE | /api/documents/:id | ✅ Implemented | 2-step delete: Storage → DB. Always AND user_id = $2. |
| GET | /api/applications | Chưa implement | — |
| POST | /api/applications | Chưa implement | — |
| PATCH | /api/applications/:id | Chưa implement | — |
| DELETE | /api/applications/:id | Chưa implement | — |
| GET | /api/v2/applications | ✅ Implemented (17/4/2026) | VÙNG 2: Controller → Service → Repository → DB. Pagination, filter by status. |
| POST | /api/v2/applications | ✅ Implemented (17/4/2026) | VÙNG 2: Tạo đơn mới (status='draft'). Bắt lỗi UNIQUE constraint ở Repository. |
| PATCH | /api/v2/applications/:id | ✅ Implemented (17/4/2026) | VÙNG 2: Validate status enum + status transition. Auto-set applied_at khi draft→submitted. |
| DELETE | /api/v2/applications/:id | ✅ Implemented (17/4/2026) | VÙNG 2: Chặn xóa đơn đã submitted/under_review. |
| GET | /api/notifications | ✅ Implemented (10/11/2026) | Nhắc hạn 7 và 1 ngày + `new_match` (tối đa 20, ẩn sau 30 ngày) + meta.unread |
| PATCH | /api/notifications/:id/read | ✅ Implemented (10/11/2026) | 404 nếu không phải của người dùng |
| PATCH | /api/notifications/readAll | ✅ Implemented (10/11/2026) | — |
| GET | /api/channels/user | ✅ Implemented (03/12/2026) | Vé nghe kênh realtime riêng tư (thay `/notifications/channel`) |
| GET | /api/alerts | ✅ Implemented (12/2026) | Theo dõi của người dùng |
| POST | /api/alerts | ✅ Implemented (12/2026) | Tối đa theo `alert_limit` (1/3/5), đủ thì xóa theo dõi cũ nhất; 409 trùng |
| PUT | /api/alerts/limit | ✅ Implemented (12/2026) | Chọn 1 / 3 / 5; hạ thì xóa theo dõi cũ nhất |
| PATCH | /api/alerts/:id | ✅ Implemented (12/2026) | Bật / tắt; 404 nếu không phải của người dùng |
| DELETE | /api/alerts/:id | ✅ Implemented (12/2026) | Giữ thông báo đã tạo |
| GET | /api/saved | Chưa implement | — |
| POST | /api/saved/:scholarshipId | Chưa implement | — |
| DELETE | /api/saved/:scholarshipId | Chưa implement | — |
| POST | /api/recommend | Chưa implement | — |
| GET | /api/forYou | ✅ Implemented (22/12/2026) | 10 học bổng hợp nhất theo CV + click, cùng bộ lọc danh sách |
| POST | /api/interactions/views | ✅ Implemented (22/12/2026) | Ghi lượt mở trang chi tiết |
| GET | /api/chatAi/status | ✅ Implemented (12/2026) | Chatbot có đang chạy không + đồng ý của người dùng |
| PUT | /api/chatAi/consent | ✅ Implemented (12/2026) | Đồng ý hoặc rút lại đồng ý dùng trợ lý AI |
| GET | /api/chatAi/conversations, /api/chatAi/conversations/:id | ✅ Implemented (12/2026) | 404 nếu không phải của người dùng |
| DELETE | /api/chatAi/conversations/:id | ✅ Implemented (12/2026) | Xóa hẳn cả tin nhắn |
| POST | /api/chatAi/messages | ✅ Implemented (12/2026) | Trả lời dạng SSE; chatbot tắt thì chế độ cơ bản |
| GET | /api/internal/scholarships/changes | ✅ Implemented (12/2026) | Chỉ `chatbot/` gọi, khóa `x-internal-key` |

---

## Admin server (`admin/be`, cổng 3001)

Server riêng, cùng database. Cookie `adminAccessToken` / `adminRefreshToken` (httpOnly), token của web sinh viên không dùng được ở đây. Trừ `/api/auth/*` và `/api/health`, mọi route cần quyền admin: chưa đăng nhập → 401, mất quyền → 403. `/api/admin/*` ở `ScholarGo-api/` đã bỏ.

| Route | Việc |
|---|---|
| `POST /api/auth/login`, `/refresh`, `/logout` · `GET /api/auth/me` | Phiên admin. Tài khoản không phải admin nhận đúng lỗi "Email hoặc mật khẩu không đúng" |
| `GET /api/stats/summary`, `/charts` | 4 ô số · dữ liệu 5 biểu đồ |
| `GET /api/users` (`role`, `status`, `search`) | Danh sách người dùng, kèm trạng thái khóa đăng nhập |
| `PATCH /api/users/:id/role`, `/status` · `POST /api/users/:id/unlockLogin` | Đổi quyền, khóa / mở, mở khóa đăng nhập. Không tự sửa mình; không bỏ được admin cuối cùng |
| `GET` / `POST /api/scholarships` · `GET` / `PATCH` / `DELETE /api/scholarships/:id` · `PATCH …/featured` | Quản lý học bổng; xóa là ẩn |
| `GET /api/applications`, `/notifications`, `/ingestionRuns`, `/auditLogs` | Chỉ xem |
| `GET /api/sessions` · `DELETE /api/sessions/:id` | Ai đang đăng nhập · đăng xuất từ xa |

Danh sách nhận `page`, `limit` và trả `meta: { page, limit, total, totalPages }`. Mọi thao tác ghi thêm một dòng vào `admin_audit_logs` trong cùng transaction.
