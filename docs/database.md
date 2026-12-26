> **Lưu ý:** tài liệu này viết khoảng 04–05/2026 (trước đây là `docs/memory*.md`) và có thể lệch với code hiện tại. Khi khác nhau, code là đúng.

# ============================================================
# SCHOLARSGO — DATABASE SCHEMA
# ============================================================
# Last Updated: 2/5/2026

---

## Tổng quan

| Database | Provider | Connection |
|----------|----------|------------|
| PostgreSQL | Supabase | Raw pg Pool (`src/config/database.config.js`) | Raw SQL — không Supabase SDK cho API |

---

## Tables

### 1. users

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Primary key |
| email | varchar(255) | UNIQUE, NOT NULL | Email đăng nhập |
| password_hash | varchar(255) | NOT NULL | Bcrypt hash |
| full_name | varchar(255) | NOT NULL | Họ tên đầy đủ |
| avatar_url | text | NULLABLE | URL avatar |
| phone | varchar(20) | NULLABLE | Số điện thoại |
| date_of_birth | date | NULLABLE | Ngày sinh |
| role | varchar(20) | NOT NULL, DEFAULT 'user' | Vai trò: `user`, `admin` |
| last_login_at | timestamptz | NULLABLE | Thời điểm đăng nhập gần nhất |
| last_seen_at | timestamptz | NULLABLE | Lần dùng web gần nhất của các phiên đã bị job dọn xóa (migration 036). Còn phiên thì xem `user_sessions.last_used_at`; job mời quay lại lấy mốc mới hơn |
| realtime_topic | uuid | NOT NULL, DEFAULT gen_random_uuid() | Tên kênh Supabase Realtime của chuông (migration 010), ngẫu nhiên để không đoán được |
| failed_login_count | integer | NOT NULL, DEFAULT 0 | Số lần nhập sai mật khẩu kể từ lần khóa gần nhất (migration 021) |
| login_lock_level | integer | NOT NULL, DEFAULT 0 | Số lần đã bị khóa đăng nhập: 0 chưa bị, 1 và 2 khóa tạm, 3 bị block |
| login_locked_until | timestamptz | NULLABLE | Còn khóa đăng nhập tạm tới lúc này |
| login_blocked_at | timestamptz | NULLABLE | Thời điểm bị block hẳn; đặt lại mật khẩu thì về NULL |
| google_sub | varchar(255) | UNIQUE (partial), NULLABLE | Mã định danh tài khoản Google (`sub` trong ID token, migration 026) |
| created_at | timestamp | DEFAULT now() | Thời điểm tạo |
| updated_at | timestamp | DEFAULT now() | Thời điểm cập nhật |

**Indexes:** `CREATE INDEX idx_users_email ON users(email);` · `CREATE UNIQUE INDEX idx_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL;`

**Khóa đăng nhập (migration `021_loginLockout.sql`):** sai 10 lần khóa 10 phút, sai thêm 5 lần khóa 20 phút, sai thêm 5 lần nữa thì block email cho tới khi đặt lại mật khẩu. Đăng nhập đúng hoặc đặt lại mật khẩu thì bốn cột về mặc định. Chi tiết luật và mã lỗi ở `docs/api.md` mục "Login lockout per email".

**Mặc định role:** Mọi user mới đăng ký đều có `role = 'user'`. Chỉ `admin` mới có quyền truy cập dashboard quản trị.

---

### 2. profiles

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Primary key |
| user_id | uuid | FK → users.id, UNIQUE, NOT NULL | Liên kết user |
| bio | text | NULLABLE | Giới thiệu bản thân |
| gpa | decimal(3,2) | NULLABLE, CHECK (0 <= gpa <= 4) | GPA (thang 4.0) |
| gpa_scale | varchar(10) | NULLABLE, DEFAULT '4.0' | Thang điểm gốc |
| english_level | varchar(50) | NULLABLE | Trình độ tiếng Anh (IELTS, TOEFL...) |
| target_country | varchar(100) | NULLABLE | Quốc gia muốn đến |
| target_major | varchar(255) | NULLABLE | Ngành học mong muốn |
| target_degree | varchar(50) | NULLABLE | Bậc học (Bachelor, Master, PhD) |
| target_intake | varchar(50) | NULLABLE | Kỳ nhập học dự kiến |
| current_degree | varchar(20) | NULLABLE | Bậc đang học (Bachelor, Master, PhD), migration 008 |
| major | varchar(100) | NULLABLE | Ngành đang học, migration 008 |
| nationality | char(2) | NULLABLE | Mã ISO quốc tịch (VN…), migration 008. NULL = chưa khai → xét điều kiện "Chưa rõ" |
| birth_year | smallint | NULLABLE, CHECK 1940–2100 | Năm sinh, migration 008. NULL = chưa khai |
| experience | text | NULLABLE | Kinh nghiệm, migration 008 |
| certificates | jsonb | NOT NULL, DEFAULT '[]', CHECK là mảng | `[{ "type": "ielts", "score": 7.0 }]`, migration 008 |
| cv_fields | text[] | NOT NULL, DEFAULT '{}' | Lĩnh vực AI đọc từ CV (≤ 5), migration 029. Chỉ `POST /profile/cv` ghi |
| cv_skills | text[] | NOT NULL, DEFAULT '{}' | Kỹ năng AI đọc từ CV (≤ 10), migration 029 |
| cv_updated_at | timestamptz | NULLABLE | Lần đọc CV gần nhất; NULL = chưa tải CV (FE nhắc tải CV), migration 029 |
| chat_consent_at | timestamptz | NULLABLE | Lúc đồng ý dùng trợ lý AI; NULL = chưa đồng ý hoặc đã rút lại, migration 027 |
| chat_consent_version | varchar(20) | NULLABLE | Phiên bản nội dung đã đồng ý; khác `CHAT_AI_CONSENT_VERSION` thì phải đồng ý lại, migration 027 |
| chat_share_questions | boolean | NOT NULL, DEFAULT false | Đồng ý riêng: cho dùng câu hỏi (đã che số điện thoại, email, số giấy tờ) để cải thiện trợ lý, migration 027 |
| created_at | timestamp | DEFAULT now() | Thời điểm tạo |
| updated_at | timestamp | DEFAULT now() | Thời điểm cập nhật |

**Indexes:**
- `CREATE INDEX idx_profiles_user_id ON profiles(user_id);`
- `CREATE INDEX idx_profiles_gpa ON profiles(gpa);`

---

### 3. documents

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Primary key |
| user_id | uuid | FK → users.id, NOT NULL | Liên kết user |
| type | varchar(50) | NOT NULL | Loại: cv, sop, transcript, recommendation_letter, other |
| file_name | varchar(255) | NOT NULL | Tên file gốc |
| storage_path | text | | Đường dẫn trong bucket private `documents`: `{user_id}/{type}/{tên}_{8 ký tự}.{đuôi}` (migration 013) |
| file_url | text | | Chỉ còn ở bản ghi trước 013 (URL công khai cũ). API trả `file_url` là link ký có hạn 1 giờ |
| file_size | integer | NOT NULL | Kích thước (bytes) |
| mime_type | varchar(100) | NOT NULL | MIME đọc từ byte đầu file (không theo Content-Type client gửi) |
| is_verified | boolean | DEFAULT false | Đã được xác minh |
| created_at | timestamp | DEFAULT now() | Thời điểm tạo |

**Indexes:**
- `CREATE INDEX idx_documents_user_id ON documents(user_id);`
- `CREATE INDEX idx_documents_type ON documents(type);`

---

### 4. scholarships

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Primary key |
| title | varchar(500) | NOT NULL | Tên học bổng |
| provider | varchar(255) | NOT NULL | Đơn vị cấp (trường/tổ chức) |
| country | varchar(100) | NOT NULL | Quốc gia, tên chuẩn tiếng Anh ("United Kingdom", "Vietnam"); mọi cách viết ("UK", "Anh", "Việt Nam") quy về đây khi ghi (`utils/scholarship/scholarshipVocabulary.js`, migration 019) |
| city | varchar(255) | NULLABLE | Thành phố |
| university | varchar(255) | NULLABLE | Trường đại học |
| degree | varchar(50) | NOT NULL | Bậc học (Bachelor, Master, PhD, Any). Lọc / theo dõi bậc X gồm cả học bổng `Any`; lọc `Any` = không giới hạn bậc |
| degree_source | varchar(10) | NULLABLE | Nguồn bậc học: category, title, admin (đủ tin, gợi ý loại nếu lệch) · body, ai, NULL (chỉ nhắc kiểm tra) |
| field_of_study | varchar(255) | NULLABLE | Ngành học |
| amount | decimal(12,2) | NULLABLE | Số tiền học bổng |
| currency | varchar(10) | DEFAULT 'USD' | Đơn vị tiền tệ |
| coverage | varchar(255) | NULLABLE | Phạm vi chuẩn: Full, Partial, Tuition, Stipend, Accommodation ("Tuition Only" → Tuition khi ghi, migration 019); chữ không nhận ra giữ nguyên |
| deadline | timestamp | NULLABLE (003) | Hạn nộp = NGÀY lịch giờ VN, lưu dạng `YYYY-MM-DD 00:00:00`: "hạn 10/12" mở tới hết 23:59 ngày 10/12 giờ VN. Còn mở khi NULL hoặc `deadline >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`. Ghi / đọc chỉ qua `utils/deadline.js`; migration 018 đưa dữ liệu cũ (23:59:59, 06:59:59, 17:00) về dạng này |
| intake | varchar(50) | NULLABLE | Kỳ nhập học |
| language | varchar(50) | NULLABLE | Ngôn ngữ giảng dạy |
| min_gpa | decimal(3,2) | NULLABLE | GPA tối thiểu (thang 4.0) |
| min_ielts | decimal(2,1) | NULLABLE | IELTS tối thiểu |
| eligible_nationalities | text[] | NULLABLE | Mã ISO quốc tịch được nhận, migration 008. **NULL = học bổng không ghi → "Chưa rõ"**, không phải "nhận mọi quốc tịch". Chỉ admin nhập; bộ kéo học bổng không điền |
| max_age | smallint | NULLABLE, CHECK 10–100 | Tuổi tối đa, migration 008. NULL = không ghi → "Chưa rõ". Chỉ admin nhập |
| eligibility | text | NULLABLE | Điều kiện ứng tuyển |
| requirements | text | NULLABLE | Hồ sơ yêu cầu |
| benefits | text | NULLABLE | Quyền lợi |
| application_url | text | NULLABLE | Link nộp đơn |
| image_url | text | NULLABLE | Ảnh banner |
| is_featured | boolean | DEFAULT false | Nổi bật |
| admin_locked_at | timestamptz | | Admin đã sửa hoặc ẩn: lượt kéo tự động không ghi đè, không bật lại (migration 014) |
| is_active | boolean | DEFAULT true | Còn hạn |
| source | varchar(100) | NULLABLE | Nguồn (scholars4dev, own...) |
| created_at | timestamp | DEFAULT now() | Thời điểm tạo |
| updated_at | timestamp | DEFAULT now() | Thời điểm cập nhật |

> Ghi chú trong `ScholarGo-api/scripts/migrations/008_profileEligibility.sql` ("NULL = nhận mọi quốc tịch") đã cũ: từ AI gợi ý Phần 2, NULL nghĩa là chưa rõ (`eligibility.service`). Không sửa migration đã chạy; mô tả đúng là bảng trên.

**Indexes:**
- `CREATE INDEX idx_scholarships_country ON scholarships(country);`
- `CREATE INDEX idx_scholarships_degree ON scholarships(degree);`
- `CREATE INDEX idx_scholarships_deadline ON scholarships(deadline);`
- `CREATE INDEX idx_scholarships_field ON scholarships(field_of_study);`
- `CREATE INDEX idx_scholarships_language ON scholarships(language);`
- `CREATE INDEX idx_scholarships_min_gpa ON scholarships(min_gpa);`
- Migration `009_searchIndexes.sql`: GIN trigram `idx_scholarships_title_trgm`, `idx_scholarships_provider_trgm` (tìm kiếm `ILIKE '%…%'`); `idx_scholarships_active_relevance_deadline` `(relevance_score DESC, deadline ASC NULLS LAST) WHERE is_active` (thứ tự mặc định của danh sách, nổi bật).
- Migration `027_chatAi.sql`: `idx_scholarships_updated_id` `(updated_at, id)` (route nội bộ `/api/internal/scholarships/changes` phân trang).

---

### 5. applications

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Primary key |
| user_id | uuid | FK → users.id, NOT NULL | User ứng tuyển |
| scholarship_id | uuid | FK → scholarships.id, NOT NULL | Học bổng ứng tuyển |
| status | varchar(50) | DEFAULT 'draft' | draft, submitted, under_review, interview, accepted, rejected, withdrawn |
| applied_at | timestamp | NULLABLE | Ngày nộp |
| notes | text | NULLABLE | Ghi chú cá nhân |
| checklist | jsonb | DEFAULT '[]' | Checklist hồ sơ |
| documents_used | jsonb | DEFAULT '[]' | Danh sách document IDs đã dùng |
| result | text | NULLABLE | Kết quả chi tiết |
| created_at | timestamp | DEFAULT now() | Thời điểm tạo |
| updated_at | timestamp | DEFAULT now() | Thời điểm cập nhật |

**Indexes:**
- `CREATE INDEX idx_applications_user_id ON applications(user_id);`
- `CREATE INDEX idx_applications_scholarship_id ON applications(scholarship_id);`
- `CREATE INDEX idx_applications_status ON applications(status);`

**Unique constraint:** `UNIQUE(user_id, scholarship_id)` — 1 user chỉ ứng tuyển 1 lần cho 1 học bổng

---

### 6. saved_scholarships

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Primary key |
| user_id | uuid | FK → users.id, NOT NULL | User lưu |
| scholarship_id | uuid | FK → scholarships.id, NOT NULL | Học bổng |
| note | text | NULLABLE | Ghi chú riêng |
| created_at | timestamp | DEFAULT now() | Thời điểm lưu |

**Unique constraint:** `UNIQUE(user_id, scholarship_id)`
**Indexes:** `CREATE INDEX idx_saved_user_id ON saved_scholarships(user_id);`

---

### 7. notifications

Migration `005_notifications.sql`. Thông báo trên chuông header.

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK | Primary key |
| user_id | uuid | FK → users.id, NOT NULL, ON DELETE CASCADE | Người nhận |
| type | varchar(20) | CHECK in ('deadline', 'new_match') | Nhắc hạn / học bổng mới khớp theo dõi |
| scholarship_id | uuid | FK → scholarships.id, NOT NULL | Học bổng liên quan |
| application_id | uuid | FK → applications.id, NULLABLE | Có khi nhắc theo đơn nháp |
| milestone | smallint | DEFAULT 0 | Mốc nhắc 7 / 1 ngày (`new_match` luôn 0; dòng cũ có thể là 14) |
| deadline_day | date | NULLABLE | Ngày hạn nộp (giờ VN) mà mốc nhắc thuộc về (migration 020); `new_match` NULL. Hạn dời / gia hạn đợt mới → nhắc lại từ đầu |
| alert_id | uuid | FK → scholarship_alerts.id, NULLABLE, ON DELETE SET NULL | Theo dõi đã tạo thông báo (migration 017); xóa theo dõi thì giữ thông báo |
| alert_filters | jsonb | NULLABLE | Bộ lọc lúc báo, giữ lại để ghi lý do khi theo dõi đã bị xóa hoặc đổi |
| read_at | timestamptz | NULLABLE | Thời điểm đọc; NULL = chưa đọc |
| match_level | smallint | NOT NULL DEFAULT 1, CHECK 1 / 2 / 3 | `new_match`: 1 khớp bộ lọc, 2 hợp hồ sơ, 3 mời quay lại, chấm theo thói quen (migration 023, mức 3 từ 033). Nhắc hạn cũng mang 1, đọc theo `type` trước |
| match_reasons / match_score | jsonb / real | NULLABLE | Lý do và điểm của mức 2, 3 (migration 023) |
| opened_at | timestamptz | NULLABLE | Lần đầu người dùng bấm mở (migration 033): admin đo tỉ lệ mở từng mức |
| dismissed_at | timestamptz | NULLABLE | "Không quan tâm" (migration 033): ẩn khỏi chuông, điểm âm cho mức 3 |
| mailed_at | timestamptz | NULLABLE | Lúc xếp mail; NULL = chưa có mail. Job nhắc hạn 2:00 dựa vào cột này để không mất mail (tên cũ `digest_sent_at`, đổi ở migration 034) |
| created_at | timestamptz | DEFAULT now() | |

**Unique constraint:** `UNIQUE NULLS NOT DISTINCT (user_id, type, scholarship_id, milestone, deadline_day)` (migration 020; `NULLS NOT DISTINCT` cần PostgreSQL 15+, máy local / CI / cloud đều chạy PostgreSQL 17) — mỗi mốc của mỗi ngày hạn chỉ nhắc một lần; `new_match` (deadline_day NULL) vẫn chỉ một dòng mỗi cặp. Dòng nhắc hạn chỉ là "đã báo mốc này": chuông tính lại lý do từ trạng thái hiện tại (đang lưu / đơn nháp / đơn đã nộp / hạn hiện tại), không dọn dòng cũ.
**Indexes:** `(user_id, created_at DESC)`, `(user_id) WHERE read_at IS NULL`, `(user_id, type, created_at DESC)` (chuông lấy riêng từng loại), `(created_at) WHERE type = 'new_match'` (job đếm lượt trong tuần), `(scholarship_id) WHERE type = 'new_match'` (job tra cặp đã báo), `(alert_id) WHERE alert_id IS NOT NULL`, `(user_id, deadline_day) WHERE type = 'deadline'` (chuông lấy nhắc hạn theo khoảng ngày hạn), `(deadline_day) WHERE type = 'deadline' AND mailed_at IS NULL` (job tìm nhắc hạn chưa có mail, migration 034).
**Realtime (migration `010_realtimeSignals.sql`):** trigger theo câu lệnh `trg_signal_notifications_inserted` gửi `realtime.send('{}', 'notification', 'user:' || users.realtime_topic, false)` cho mỗi người có thông báo mới; `trg_signal_scholarships_inserted` trên `scholarships` gửi `{ count }` lên kênh `scholarships`. Gửi lỗi chỉ `WARNING`, không làm hỏng INSERT.

### 7b. scholarship_alerts

Migration `017_scholarshipAlerts.sql`. Bộ lọc người dùng theo dõi để nhận thông báo học bổng mới.

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK | |
| user_id | uuid | FK → users.id, NOT NULL, ON DELETE CASCADE | Chủ theo dõi |
| filters | jsonb | NOT NULL | Tối đa 9 tiêu chí: search, country, degree, language, coverage, field, min_gpa, min_ielts, amount_min |
| enabled | boolean | DEFAULT true | Tắt vẫn tính vào giới hạn 5 |
| enabled_at | timestamptz | DEFAULT now() | Chỉ báo học bổng có `created_at` từ mốc này; bật lại thì dời tới hiện tại |
| created_at | timestamptz | DEFAULT now() | Theo dõi tạo sớm được ưu tiên khi một học bổng khớp nhiều theo dõi |

**Unique:** `UNIQUE(user_id, filters)` (jsonb không phụ thuộc thứ tự khóa). **Trigger** `trg_limit_scholarship_alerts`: khóa theo người dùng rồi đếm, quá 5 thì bỏ dòng (chặn nhiều request song song). Giới hạn người dùng tự chọn nằm ở `profiles.alert_limit` (SMALLINT, mặc định 5, CHECK 1 / 3 / 5, migration 032); trigger vẫn là trần cứng 5. **Index:** `(created_at, id) WHERE enabled`. RLS bật, không policy.

**Cột mới ở `scholarships`:** `alerts_checked_at timestamptz` — NULL = chưa xét với các theo dõi (học bổng có sẵn lúc migrate coi như đã xét). Index `(relevance_score DESC, deadline) WHERE alerts_checked_at IS NULL AND is_active`. Lưu ý `scholarships.created_at` không có múi giờ (UTC) còn `enabled_at` có múi giờ: so sánh qua `parseUtc()`.

### 7c. notification_preferences

Migration `033_notificationPipeline.sql`. Kênh nhận của từng loại thông báo, thay `profiles.match_alerts` / `profiles.email_digest` (đã chép sang rồi bỏ cột).

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| user_id | uuid | PK, FK → users.id, ON DELETE CASCADE | Không có dòng = dùng mặc định |
| deadline / filter / profile / interest | varchar(10) | NOT NULL, CHECK in ('instant', 'bell', 'off') | Mặc định instant / instant / off / instant (migration 034 bỏ kênh `digest`, ai đang dùng chuyển thành `instant`) |
| updated_at | timestamptz | DEFAULT now() | |

RLS bật, không policy.

### 7d. email_outbox

Migration `033_notificationPipeline.sql`. Hàng đợi mail (outbox pattern): nơi tạo mail chỉ ghi vào đây, worker mỗi phút lấy ra gửi.

| Column | Type | Mô tả |
|--------|------|-------|
| id, user_id | uuid | `user_id` FK → users.id ON DELETE CASCADE |
| kind | varchar | `deadline` (nhắc hạn) / `new_match` (học bổng mới Chủ nhật) / `comeback` (mời quay lại), migration 034 |
| to_email, subject, html, body_text, headers | | Nội dung đã dựng sẵn; `headers` jsonb (List-Unsubscribe) |
| dedupe_key | text UNIQUE | Chống xếp trùng (vd. `deadline:<user>:<id thông báo>:<số dòng>`) |
| status | varchar | `pending` → `sending` → `sent`, lỗi quá 5 lần → `failed` |
| attempts, next_attempt_at, locked_at, sent_at, last_error | | Thử lại sau 1 / 5 / 30 / 120 phút; `sending` kẹt quá 10 phút được lấy lại |

**Hàm** `claim_email_outbox(p_limit)`: lấy dòng đến hạn bằng `FOR UPDATE SKIP LOCKED` (nhiều server không gửi trùng), chỉ `service_role` gọi được. RLS bật, không policy.

**Lịch gọi backend:** migration `035_backendCron.sql`, schema riêng `backend_cron` (không mở qua API), cách bật ở `docs/release.md`. Nhật ký chạy của `pg_cron` (`cron.job_run_details`) giữ 30 ngày, migration `037_cronLogCleanup.sql`.

### 8. user_sessions

Migration `006_userSessions.sql`. Mỗi dòng là một thiết bị đăng nhập; database chỉ giữ SHA-256 của refresh token hiện tại và token liền trước để xoay vòng an toàn.

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Session ID (`sid` trong access token) |
| user_id | uuid | FK → users.id, ON DELETE CASCADE | Chủ phiên |
| refresh_token_hash | text | NOT NULL | SHA-256 refresh token hiện tại |
| previous_token_hash | text | NULLABLE | Hash token trước lần xoay gần nhất |
| rotated_at | timestamptz | NULLABLE | Lần xoay gần nhất |
| device_name | text | NULLABLE | Tên suy từ User-Agent |
| last_used_at | timestamptz | NOT NULL, DEFAULT now() | Lần refresh gần nhất |
| expires_at | timestamptz | NOT NULL | Hạn refresh token |
| revoked_at | timestamptz | NULLABLE | Thời điểm thu hồi |
| revoked_reason | text | NULLABLE | Lý do thu hồi, không có CHECK: `logout`, `device_limit`, `reused`, `locked`, `role_changed`, `password_reset`, `password_changed` (xem `SESSION_REVOKE_REASON` ở `constants/auth.js`; `device_limit` do câu SQL giới hạn thiết bị ghi) |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Thời điểm tạo |

**Indexes:** partial `(user_id, last_used_at DESC) WHERE revoked_at IS NULL`; `(expires_at)`.
Giới hạn ba thiết bị được áp dụng trong một transaction khóa dòng user; job dọn xóa phiên hết hạn và phiên bị thu hồi quá bảy ngày, chép `last_used_at` sang `users.last_seen_at` trước khi xóa.

---

### 9. scholarship_views

Migration `029_personalization.sql`. Lượt mở trang chi tiết dùng cho cá nhân hóa (`GET /forYou`): mỗi người mỗi học bổng mỗi ngày giờ VN một dòng. Chỉ đọc 30 ngày gần nhất; job 3:30 hằng ngày xóa dòng cũ hơn.

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| user_id | uuid | FK → users.id, ON DELETE CASCADE | Người xem |
| scholarship_id | uuid | FK → scholarships.id, ON DELETE CASCADE | Học bổng |
| viewed_on | date | NOT NULL, DEFAULT ngày VN | Ngày xem |

**Khóa chính:** `(user_id, scholarship_id, viewed_on)` (chặn trùng trong ngày). **Indexes:** `(user_id, viewed_on)`, `(viewed_on)`. RLS bật, không policy.

---

### 10. scholarship_searches

Migration `030_scholarshipSearches.sql`. Lượt tìm ở trang Khám phá (`GET /scholarships?search=`, người đã đăng nhập) làm tín hiệu cho `GET /forYou`. Chỉ lưu giá trị chuẩn nhận ra từ từ khóa (`utils/scholarship/scholarshipSearch.js`: "học bổng Nhật thạc sĩ" → Japan + Master), không lưu chữ gốc; từ khóa không có từ vựng nào thì không ghi. Chỉ đọc 30 ngày; job 3:30 xóa dòng cũ hơn cùng lượt xem.

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| user_id | uuid | FK → users.id, ON DELETE CASCADE | Người tìm |
| term_key | text | NOT NULL | Khóa gộp trùng của tổ hợp, vd. `Japan|Master|` |
| countries | text[] | NOT NULL, DEFAULT '{}' | Nước chuẩn nhận ra |
| degrees | text[] | NOT NULL, DEFAULT '{}' | Bậc học chuẩn nhận ra |
| coverages | text[] | NOT NULL, DEFAULT '{}' | Mức tài trợ chuẩn nhận ra |
| searched_on | date | NOT NULL, DEFAULT ngày VN | Ngày tìm |

**Khóa chính:** `(user_id, term_key, searched_on)` (cùng tổ hợp trong ngày là một lượt). **Indexes:** `(user_id, searched_on)`, `(searched_on)`. RLS bật, không policy.

---

### 11. admin_audit_logs

Nhật ký thao tác admin, migration 031. Chỉ `admin/be` ghi (cùng transaction với thao tác), không có API sửa / xóa. RLS bật, không policy.

| Column | Type | Mô tả |
|---|---|---|
| admin_id, admin_email | uuid, varchar | Ai làm. Không khóa ngoại: xóa tài khoản vẫn giữ được nhật ký |
| action | varchar | Việc đã làm |
| target_type, target_id, target_label | | Đối tượng: người dùng, học bổng, phiên |
| details | jsonb | Chi tiết, vd. quyền cũ → mới |
| ip, created_at | | Từ đâu, lúc nào |

---

### 12. chat_conversations

Migration `027_chatAi.sql`. Hội thoại của trang `/chat` (`/api/chatAi`).

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Primary key |
| user_id | uuid | FK → users.id, ON DELETE CASCADE, NOT NULL | Chủ hội thoại; mọi truy vấn lọc theo cột này |
| title | varchar(200) | NOT NULL | 80 ký tự đầu của câu hỏi đầu tiên |
| scholarship_id | uuid | FK → scholarships.id, ON DELETE SET NULL, NULLABLE | Học bổng đang hỏi (nút "Hỏi AI" ở trang chi tiết). Học bổng bị xóa thì hội thoại vẫn còn |
| created_at / updated_at | timestamptz | NOT NULL, DEFAULT now() | `updated_at` đổi mỗi khi có tin mới |

**Indexes:** `(user_id, updated_at DESC)`. RLS bật, không policy.

---

### 13. chat_ai_messages

Migration `027_chatAi.sql`, `028_chatAiClientMessageId.sql`. Tin nhắn của hội thoại; xóa hội thoại là xóa hẳn tin nhắn. Bảng `chat_messages` của route cũ `/api/chat` là bảng khác.

| Column | Type | Constraints | Mô tả |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Primary key |
| conversation_id | uuid | FK → chat_conversations.id, ON DELETE CASCADE, NOT NULL | Hội thoại |
| user_id | uuid | FK → users.id, ON DELETE CASCADE, NOT NULL | Lặp lại để mọi truy vấn tin nhắn lọc thẳng theo người dùng |
| role | varchar(20) | NOT NULL, CHECK in ('user', 'assistant') | Người dùng hay trợ lý |
| content | text | NOT NULL | Câu hỏi, hoặc câu trả lời đã gộp đủ |
| sources | jsonb | NOT NULL, DEFAULT '[]' | Thẻ nguồn đúng như sự kiện SSE `sources` |
| mode | varchar(10) | NULLABLE, CHECK in ('ai', 'basic') | Chỉ tin của trợ lý: AI trả lời hay chế độ cơ bản |
| incomplete | boolean | NOT NULL, DEFAULT false | Bị ngắt giữa chừng, chỉ lưu phần đã có |
| client_message_id | uuid | NULLABLE | Khóa FE tạo cho mỗi câu hỏi, giữ nguyên khi "Thử lại" để không lưu hai lần (migration 028) |
| created_at | timestamptz | NOT NULL, DEFAULT now() | Thời điểm lưu |

**Indexes:** `(conversation_id, created_at)`; UNIQUE `(conversation_id, client_message_id) WHERE client_message_id IS NOT NULL`; `(user_id, client_message_id) WHERE client_message_id IS NOT NULL`. RLS bật, không policy.

---

## Phiên bản và múi giờ

PostgreSQL 17 ở cả ba nơi: Supabase local (`supabase/config.jsonc`), CI và Supabase cloud (vùng `ap-south-1`). Múi giờ DB để mặc định **UTC**: cột `TIMESTAMP DEFAULT now()` (vd. `scholarships.created_at`) lưu giờ UTC và code đọc theo giả định đó (`parseUtc`). "Hôm nay", "còn mở", "còn N ngày" luôn tính theo giờ VN trong code / SQL (`AT TIME ZONE 'Asia/Ho_Chi_Minh'`, `utils/deadline.js`), không dựa vào múi giờ của DB. Không đổi múi giờ DB sang giờ VN: dữ liệu cũ và mới sẽ lệch 7 tiếng.

## RLS (Row Level Security)

Migration `011_rlsLockdown.sql` (25/11/2026): **mọi bảng bật RLS, không có policy nào**, quyền bảng của `anon` / `authenticated` bị thu.

- Vì sao: app dùng auth tự viết (bảng `users` + JWT riêng), không dùng Supabase Auth. Các policy cũ theo `auth.uid()` vô nghĩa (luôn NULL), còn `scholarships_admin_insert` / `_update` (`WITH CHECK (true)`) cho khóa anon công khai thêm / sửa học bổng.
- Backend không bị ảnh hưởng: supabase-js dùng service role (bỏ qua RLS), pool `pg` đăng nhập bằng chủ bảng.
- Quyền theo người dùng (`user_id`) do backend kiểm (`ScholarGo-api/CLAUDE.md` 4.7), không dựa vào RLS.
- Bảng mới: `ENABLE ROW LEVEL SECURITY`, không tạo policy. Kiểm bằng `npm run test:integration` (`ScholarGo-api/tests/integration/rlsLockdown.test.js`) trên Supabase local.

---

## Seeding Plan

- Target: 500+ scholarships trước tuần 6 (6/5/2026)
- Nguồn seed: scholarships4dev.com RSS, web scraping, manual entry
- Script: `ScholarGo-api/scripts/ingest.js`
- **Trạng thái: ✅ Phase 1 hoàn thành — 53 scholarships đã seed (27/3/2026)**

### Đã seed phase 1 (27/3/2026): 53 records
| # | Quốc gia | Bậc học | Ghi chú |
|---|----------|---------|---------|
| 1-8 | USA | Bachelor/Master/PhD/Any | Fulbright, Harvard, MIT, Stanford, Yale... |
| 9-14 | UK | Master/PhD | Chevening, Rhodes, Gates Cambridge, LSE... |
| 15-17 | Australia | Master | Australia Awards, Melbourne, ANU |
| 18-21 | Canada | Bachelor/PhD | Vanier, Lester Pearson, UBC, McGill |
| 22-25 | Germany | Master | DAAD Helmut Schmidt, EPOS, Heinrich Böll... |
| 26-28 | Netherlands | Master | Holland Scholarship, Erasmus Mundus, TU Delft |
| 29-30 | France | Master | Éiffel, PSL University |
| 31-33 | Japan | Master/PhD | MEXT, Kyoto, University of Tokyo |
| 34-36 | Singapore | Bachelor/Master/PhD | NUS ASEAN, NUSGS, Lee Kuan Yew |
| 37-38 | Sweden | Master | Swedish Institute, Uppsala |
| 39-40 | Ireland | Master | GoI, Trinity College |
| 41 | Switzerland | PhD | Swiss Government Excellence |
| 42-43 | New Zealand | Master | NZIS, Auckland |
| 44 | Belgium | Master | VLIR-UOS |
| 45 | Finland | Master | Helsinki |
| 46 | Norway | Master | UiO |
| 47 | South Korea | Master | KGSP |
| 48 | Austria | Master | ADC |
| 49 | Spain | PhD | La Caixa INPhINIT |
| 50 | Italy | Master | Politecnico di Milano |
| 51 | China | Master | CSC |
| 52 | Taiwan | Master | ICDF |
| 53 | Poland | Master | NAWA |

### Tiếp theo cần seed thêm ~447 records để đạt target 500+

---

## Migration Log

| Date | Version | Changes |
|------|---------|---------|
| 26/3/2026 | v0.1 | Initial schema — 6 tables created |
| 27/3/2026 | v0.2 | Deploy lên Supabase local Docker. Thêm: RLS policies đầy đủ, auto-update `updated_at` trigger, indexes mở rộng. 6 tables + 16 indexes + 20 policies. |
| 20/4/2026 | v0.3 | Refactor toàn bộ backend sang OOP 4-layer architecture (Scholarship, Profile, Document modules). Thêm DocumentRepository, container.js wiring đầy đủ. |
| 2/5/2026 | v0.4 | Thêm 2 cột vào bảng `users`: `role` (varchar, DEFAULT 'user') và `last_login_at` (timestamptz). Refactor Auth module hoàn tất OOP 4 tầng với EventBus. Hợp nhất Auth V1+V2 tại `/api/auth/*`. |
| 13/11/2026 | v0.5 | Thêm `user_sessions` để xoay refresh token, giới hạn 3 thiết bị và thu hồi phiên. |
| 03/12/2026 | v0.6 | Migration 021: thêm 4 cột khóa đăng nhập tăng dần vào `users` (`failed_login_count`, `login_lock_level`, `login_locked_until`, `login_blocked_at`). |

## Supabase Cloud Setup

Dự án dùng Supabase Cloud (không còn dùng Docker):

1. Tạo project ở supabase.com.
2. Điền `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` và các biến `PG_*` vào `ScholarGo-api/.env.local` (xem `ScholarGo-api/.env.example`).
3. Tạo bảng: trong `ScholarGo-api/` chạy `npm run migrate -- --allow-remote` (chạy `scripts/migrations/000_baseline.sql` → mới nhất, ghi lại vào bảng `schema_migrations`). DB đã dựng tay từ trước thì cứ chạy thường: mọi file chạy lại không lỗi, phần còn thiếu được bù. Xem trước bằng `--dry-run` (không ghi gì).

Dựng DB trên máy (Supabase local) để thử và chạy test tích hợp: `docs/lab.md`.
4. Xem dữ liệu bằng Supabase Dashboard → Table Editor.

---

## Backend OOP Architecture (cập nhật 20/4/2026)

> **Nguồn:** Các nhánh `feature/scholarships-oop`, `feature/profile-oop`, `feature/document-oop`

### Nguyên tắc 4-Layer (bất biến)

```
Routes → Controller → Service → Repository → DB
```

| Layer | Trách nhiệm | Quy tắc |
|-------|-------------|----------|
| **Controller** | HTTP handling, parse req/res | KHÔNG chứa business logic hay SQL |
| **Service** | Business logic, validation, rollback | KHÔNG chứa SQL, nhận model qua constructor (có giá trị mặc định) |
| **Repository** | Toàn bộ SQL của module | Kế thừa `BaseRepository`, KHÔNG SQL ở tầng khác |
| **DB** (`configs/database.config.js`) | Raw pg Pool, `query()` + `queryOne()` | Singleton, inject vào Repository |

### Kết nối các tầng (không còn `container.js`)

- Mỗi tầng tự tạo tầng dưới bằng tham số mặc định của constructor: `constructor(model = new ProfileModel())`.
- Route tạo controller một lần ở đầu file và bind method bằng `utils/bindControllerMethods`.
- Test truyền model giả vào constructor của service.

```
Supabase client / pg Pool → XModel → XService → XController
```

### Quy tắc viết Class

- **Constructor:** nhận dependency qua tham số (không import trực tiếp bên trong class)
- **Public async methods:** `async function` expressions (`methodName = async function methodName(params) {}`). Bind controller handlers before passing them to Express.
- **Private methods/helpers:** dùng `#methodName` (JS private field syntax)
- **Error helper:** `#throwError(message, statusCode)` — throw Error có `.statusCode` và `.isOperational = true`
- **Guard helper:** `#ensureFound(item, message)` — throw 404 nếu item null

### Module: Scholarship (`feature/scholarships-oop`)

**Commits:** `781ebbc` → `6f860c9`

**ScholarshipRepository** — `ScholarGo-api/src/repositories/scholarship.repository.js`

| Method | Mô tả |
|--------|--------|
| `findAll(filters, userId)` | Danh sách có filter + pagination + `is_saved`. Trả `{ data, meta }` |
| `findFeatured()` | Lấy 6 học bổng nổi bật (`is_featured=true`, deadline còn hạn) |
| `findCountries()` | Danh sách country distinct |
| `findById(id, userId)` | Chi tiết 1 học bổng + `is_saved` flag |
| `#buildWhereClause(filters)` | Nội bộ: xây WHERE clause từ filters object |
| `#attachSavedStatus(rows, userId)` | Nội bộ: batch check saved_scholarships |
| `#checkSavedStatus(userId, scholarshipId)` | Nội bộ: check 1 scholarship có được save không |

**Filters hỗ trợ:** `country`, `degree`, `field`, `language`, `min_gpa`, `min_ielts`, `deadline_from`, `deadline_to`, `amount_min`, `coverage`, `featured`, `search`, `page`, `limit` (max 50)

**ScholarshipService** — `ScholarGo-api/src/services/scholarship/scholarship.service.js`

| Method | Mô tả |
|--------|--------|
| `getAll(filters, userId)` | Gọi `repo.findAll()` |
| `getFeatured()` | Gọi `repo.findFeatured()` |
| `getCountries()` | Gọi `repo.findCountries()` |
| `getById(id, userId)` | Gọi `repo.findById()`, throw 404 nếu không có |

---

### Module: Profile (`feature/profile-oop`)

**Commits:** `16d0039` → `23fe92f`

**ProfileRepository** — `ScholarGo-api/src/repositories/profile.repository.js`

| Method | Mô tả |
|--------|--------|
| `findByUserId(userId)` | Lấy profile + documents, tự tạo profile nếu chưa có (upsert) |
| `upsertProfile(userId, updates)` | INSERT … ON CONFLICT DO UPDATE. Nếu có `full_name` → sync sang bảng `users` |
| `#buildProfileUpdateSets(updates)` | Nội bộ: whitelist + extract values từ updates |

**Whitelist fields được phép update:** `bio`, `gpa`, `gpa_scale`, `english_level`, `target_country`, `target_major`, `target_degree`, `target_intake`

**ProfileService** — `ScholarGo-api/src/services/profile/profile.service.js`
- Không có SQL, chỉ gọi `profileRepo` methods
- Nhận `profileRepository` qua constructor

**ProfileController** — `ScholarGo-api/src/controllers/profile/profile.controller.js`
- Class + async function expressions
- Inject `profileService` qua constructor
- Route tạo controller và bind method

---

### Module: Document (`feature/document-oop`)

**Commit:** `f0aff4e` — 20/4/2026 17:02 (commit mới nhất)

**DocumentRepository** — `ScholarGo-api/src/repositories/document.repository.js`

| Method | Mô tả |
|--------|--------|
| `findAllByUserId(userId)` | SELECT * documents ORDER BY created_at DESC |
| `findByIdAndUserId(id, userId)` | Ownership check — trả `null` nếu không tìm thấy |
| `insertDocument({ userId, docType, fileName, fileUrl, fileSize, mimeType })` | INSERT RETURNING * |
| `deleteByIdAndUserId(id, userId)` | Tìm + xóa record, trả về `storagePath` để Service xóa file vật lý |
| `#extractStoragePath(publicUrl)` | Nội bộ: parse Supabase Storage URL → `documents/uuid/type/file.ext` |

**DocumentService** — `ScholarGo-api/src/services/document/document.service.js`

| Method | Mô tả |
|--------|--------|
| `getAll(userId)` | Lấy danh sách documents |
| `upload(userId, docType, file)` | Validate type + file → upload Storage → insert DB. Nếu DB lỗi → rollback xóa file |
| `remove(userId, documentId)` | Tìm doc → xóa file Storage → xóa DB record |

**Valid document types:** `cv`, `sop`, `transcript`, `recommendation_letter`, `other`

**Upload rollback pattern:**
```js
// Nếu insertDocument thất bại, tự động xóa file đã upload:
await deleteFile(uploadResult.storagePath);
```

**DocumentController** — `ScholarGo-api/src/controllers/document/document.controller.js`
- Class + async function expressions, inject `documentService` qua constructor
- Route tạo controller và bind method

**Document Routes** — `ScholarGo-api/src/routes/document.routes.js`

| Method | Route | Middleware | Handler |
|--------|-------|------------|---------|
| GET | `/api/documents` | `auth` | `documentController.getAll` |
| POST | `/api/documents/upload` | `auth, upload.single('file'), handleUploadError` | `documentController.upload` |
| DELETE | `/api/documents/:id` | `auth` | `documentController.remove` |

> **Lưu ý `handleUploadError`:** Phải đặt sau `upload.single('file')` để bắt lỗi `MulterError` và format JSON 400 thay vì crash server.

---

### Cấu trúc thư mục Backend (sau OOP refactor)

```
ScholarGo-api/src/
├── controllers/
│   ├── document.controller.js
│   ├── profile.controller.js
│   └── scholarship.controller.js
├── services/
│   ├── document.service.js
│   ├── profile.service.js
│   ├── scholarship.service.js
│   ├── application-v2.service.js
├── repositories/
│   ├── base.repository.js    ← Base class kế thừa
│   ├── document.repository.js
│   ├── profile.repository.js
│   ├── scholarship.repository.js
│   └── application.repository.js
├── routes/
│   ├── document.routes.js
│   ├── profile.routes.js
│   └── scholarship.routes.js
└── utils/
    ├── db.js                 ← Raw pg Pool singleton
    └── responseHelper.js     ← success(), created() helpers
```
