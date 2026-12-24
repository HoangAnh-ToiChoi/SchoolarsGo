# Spec — Notification Pipeline

Bản đọc nhanh cho người: [`overview.md`](overview.md). File này là hợp đồng kỹ thuật để code và review. Code lệch spec thì sửa spec cùng PR.

## 1. Mục tiêu và phạm vi

- Gom 4 nguồn thông báo (nhắc hạn, mức 1 bộ lọc, mức 2 hồ sơ, mức 3 thói quen) vào **một luồng**: sự kiện → matcher → gộp (ưu tiên, chống trùng, ngân sách) → `notifications` → giao theo kênh → `email_outbox` → worker gửi.
- Người dùng chọn kênh cho từng loại (`notification_preferences`).
- Mọi mail đi qua hàng đợi có thử lại (outbox pattern).
- Admin mô phỏng bằng **sự kiện giả trên code thật**; gỡ `demoJob.service` (bốc ngẫu nhiên) và mẫu mail demo.
- Không đổi: realtime chuông (trigger migration 010), luật mức 1 (`alertMatch`), luật điều kiện cứng (`eligibility.service`), dịch vụ AI xếp hạng (`rankClient`).

## 2. Dữ liệu (migration `033_notificationPipeline.sql`, chạy lại nhiều lần không lỗi)

### 2.1 `notification_preferences` (mới)

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| user_id | uuid | PK, FK users ON DELETE CASCADE | |
| deadline | varchar(10) | NOT NULL DEFAULT 'instant', CHECK kênh | Nhắc hạn |
| filter | varchar(10) | NOT NULL DEFAULT 'digest' | Mức 1 |
| profile | varchar(10) | NOT NULL DEFAULT 'off' | Mức 2 (cần thêm `profiles.ai_consent`) |
| interest | varchar(10) | NOT NULL DEFAULT 'digest' | Mức 3 |
| updated_at | timestamptz | DEFAULT now() | |

- Kênh: `instant` (chuông + mail ngay) · `digest` (chuông + mail tóm tắt thứ Hai) · `bell` (chỉ chuông) · `off` (không tạo thông báo).
- Không có dòng = dùng mặc định trong `constants/notificationPreference.js` (trùng DEFAULT của bảng).
- Backfill từ cột cũ rồi **xóa** `profiles.match_alerts`, `profiles.email_digest` (và index `idx_profiles_match_alerts`):
  - `profile = match_alerts ? (email_digest ? 'digest' : 'bell') : 'off'`
  - `filter = interest = email_digest ? 'digest' : 'bell'`
- RLS bật, không policy (chỉ backend service role).

### 2.2 `notifications` (sửa)

- `match_level` CHECK mở thành `IN (1, 2, 3)`; 3 = thói quen (mức 3).
- Thêm `opened_at timestamptz` (bấm mở từ chuông/mail) và `dismissed_at timestamptz` ("Không quan tâm").
- `match_reasons` dùng cho mức 2 và 3; `match_score` cho mức 2 và 3.
- Index mới: `(user_id, dismissed_at) WHERE dismissed_at IS NOT NULL` (đọc tín hiệu âm).

### 2.3 `email_outbox` (mới)

| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK users ON DELETE CASCADE | |
| kind | varchar(10) CHECK in ('instant','digest') | |
| to_email, subject | text NOT NULL | |
| html, body_text | text NOT NULL | |
| headers | jsonb | List-Unsubscribe… |
| dedupe_key | text UNIQUE NOT NULL | Chống xếp trùng |
| status | varchar(10) DEFAULT 'pending', CHECK in ('pending','sending','sent','failed') | |
| attempts | smallint DEFAULT 0 | |
| next_attempt_at | timestamptz DEFAULT now() | |
| locked_at, sent_at | timestamptz | |
| last_error | text | |
| created_at | timestamptz DEFAULT now() | |

- Index: `(next_attempt_at) WHERE status IN ('pending','sending')`, `(created_at DESC)`.
- Hàm `claim_email_outbox(p_limit int)` (SECURITY DEFINER, chỉ service role được EXECUTE): `UPDATE … SET status='sending', attempts=attempts+1, locked_at=now()` cho các dòng `status='pending' AND next_attempt_at<=now()` **hoặc** `status='sending' AND locked_at < now() - 10 phút` (worker chết giữa chừng), chọn bằng `FOR UPDATE SKIP LOCKED`, `RETURNING *`.

## 3. Hằng số

| Hằng | Giá trị | File |
|---|---|---|
| `NOTIFICATION_CHANNEL` | instant / digest / bell / off | `constants/notificationPreference.js` |
| `NOTIFICATION_KIND` | deadline / filter / profile / interest | nt |
| `DEFAULT_PREFERENCES` | deadline instant, filter digest, profile off, interest digest | nt |
| `NOTIFY_WEEKLY_BUDGET` | 10 (mọi `new_match` một người một tuần, tính từ 0h thứ Hai giờ VN) | `constants/notificationPipeline.js` |
| `MATCH_LEVEL.INTEREST` | 3 | `constants/profileMatch.js` |
| `INTEREST_WEEKLY_LIMIT` | 3 | `constants/interestMatch.js` |
| `INTEREST_MIN_SCORE` | 0.6 | nt |
| `INTEREST_MIN_POINTS` | 10 (tổng điểm hành vi dương) | nt |
| `INTEREST_MAX_USERS` | 200 người mỗi lượt | nt |
| `FOR_YOU_ACTION_POINTS.dismiss` | −3 | `constants/forYou.js` |
| `FOR_YOU_HALF_LIFE_DAYS` | 7 | nt |
| `OUTBOX_BATCH` | 20 | `constants/emailOutbox.js` |
| `OUTBOX_MAX_ATTEMPTS` | 5 | nt |
| `OUTBOX_BACKOFF_MINUTES` | [1, 5, 30, 120] | nt |

## 4. Luồng backend

### 4.1 Học bổng mới — `notificationPipeline.service.runNewScholarships({ now, userId?, scholarships?, simulate? })`

1. `scholarships` = truyền vào (mô phỏng) hoặc `alertMatchModel.findUncheckedByRank()`; rỗng → `{ checked: 0 }`.
2. Ba matcher trả **ứng viên** `{ user_id, scholarship_id, match_level, …lý do }`, không tự ghi DB:
   - `alertMatchService.collect(scholarships, now, { userId, ignoreEnabledAt })` — luật cũ (bộ lọc, 10/bộ lọc/tuần, theo dõi tạo trước học bổng).
   - `profileMatchService.collect(ids, now, { userId, taken })` — `eligibility` loại trượt + `rankClient` chấm, ngưỡng `PROFILE_MATCH_THRESHOLD`, 5/tuần. Người được xét: `notification_preferences.profile != 'off'` **và** `profiles.ai_consent`.
   - `interestMatchService.collect(scholarships, now, { userId, taken })` — mục 4.2.
3. Gộp `#merge`: theo thứ tự mức 1 > 2 > 3, mỗi cặp người–học bổng giữ một dòng; bỏ cặp đã báo trước đó; bỏ kênh `off`; cắt theo `NOTIFY_WEEKLY_BUDGET − đã dùng tuần này`.
4. Ghi `notifications` (upsert ignoreDuplicates, `.select()` trả **chỉ dòng mới**).
5. `notificationDelivery.dispatch(inserted, now)`.
6. Không phải mô phỏng → đánh dấu `alerts_checked_at` (như cũ). Mức 2/3 lỗi chỉ bỏ mức đó, không hỏng lượt (giữ hành vi cũ).

### 4.2 Mức 3 — `interestMatch.service`

- Người được xét: `interest != 'off'`, có hành vi 30 ngày (xem / lưu / nộp đơn / tìm), tối đa `INTEREST_MAX_USERS`.
- Mỗi người: `forYouService.buildUserContext(userId, now)` (tách từ `getForYou`, dùng chung) → `interests.totalPoints < INTEREST_MIN_POINTS` thì bỏ.
- Ứng viên: học bổng mới không trượt `eligibility`, chưa lưu / chưa có đơn, chưa báo.
- Điểm `forYouScoreService.score(context, scholarship)`; giữ điểm ≥ `INTEREST_MIN_SCORE`, xếp giảm dần, lấy `INTEREST_WEEKLY_LIMIT − đã dùng`.
- Dòng: `match_level 3, match_score, match_reasons [reason]`.

### 4.3 Thay đổi bộ chấm điểm "Dành cho bạn" (ảnh hưởng cả trang Khám phá)

- **Phai theo thời gian**: điểm tín hiệu × `0.5^(tuổi ngày / FOR_YOU_HALF_LIFE_DAYS)` (xem dùng `viewed_on`, tìm `searched_on`, lưu/đơn `created_at`).
- **Tín hiệu âm**: thông báo `dismissed_at` trong 30 ngày → `{ points: −3, scholarship }`.
- `buildInterests`: `totalPoints` chỉ cộng điểm dương; độ tập trung (`#concentration`) chỉ tính giá trị dương; share âm được phép (kéo điểm xuống), điểm cuối kẹp `[0, 1]`.

### 4.4 Nhắc hạn

- `notificationJob` 7h sáng: `notificationService.generateDeadlineReminders({ now, userId? })` trả **dòng mới ghi** → bỏ người có `deadline = 'off'` trước khi ghi → `dispatch`.
- Luật lý do giữ nguyên (đã lưu + đơn nháp; đơn đã nộp thì thôi; mốc 14/7/1).

### 4.5 Giao theo kênh — `notificationDelivery.service.dispatch(rows, now)`

- Đọc `notification_preferences` + email của người trong `rows` (một truy vấn mỗi loại, không N+1).
- Kênh của dòng: `deadline` cho `type='deadline'`, ngược lại theo `match_level` (1 filter, 2 profile, 3 interest).
- `instant`: gom theo người → một mail (`utils/notificationMail.js`, có lý do từng dòng) → `emailOutbox.enqueue` với `dedupe_key = instant:<userId>:<id nhỏ nhất>:<số dòng>` → đặt `digest_sent_at = now` cho các dòng đó (mail tóm tắt không lặp lại).
- `digest` / `bell`: không làm gì thêm (chuông đã có realtime).

### 4.6 Mail tóm tắt thứ Hai — `weeklyDigest.service`

- Lấy `new_match` 7 ngày, `digest_sent_at IS NULL`, chỉ dòng mà kênh hiện tại của người = `digest`.
- Gom 3 nhóm: Khớp theo dõi · Hợp hồ sơ · Có thể bạn quan tâm (≤ 10/nhóm), còn mở hạn.
- `enqueue` (`dedupe_key = digest:<userId>:<ngày thứ Hai>`) rồi đặt `digest_sent_at`. Không gửi trực tiếp nữa (bỏ claim/release cũ).
- Link hủy: đổi mọi kênh `digest` của người đó thành `bell`.
- `sendPreview(userId, now)` (mô phỏng): giống trên cho một người, `dedupe_key = digestPreview:<userId>:<epoch ms>`, không đặt `digest_sent_at`.

### 4.7 Hàng đợi — `emailOutbox.service`

- `enqueue(mail)`: upsert ignoreDuplicates theo `dedupe_key`.
- `processBatch({ limit })`: mail chưa cấu hình → trả `{ skipped: 'mail_off' }`, giữ nguyên hàng đợi. Ngược lại RPC `claim_email_outbox` → gửi song song tối đa `limit` → thành công `sent` + `sent_at`; lỗi → `attempts >= OUTBOX_MAX_ATTEMPTS` ? `failed` : `pending` + `next_attempt_at = now + OUTBOX_BACKOFF_MINUTES[attempts-1]`, ghi `last_error` (cắt 500 ký tự).
- Job `emailOutboxJob`: `* * * * *` (mỗi phút), single-flight trong tiến trình.

### 4.8 Mô phỏng (thay `demoJob.service`) — `simulation.service`

Route sinh viên `POST /api/jobs/:job/run` (khóa `x-job-key`, body `{ userId }`), `:job`:

| job | Làm gì | Trả về |
|---|---|---|
| `simulateNewScholarships` | Lấy ≤ 50 học bổng **thật** đang mở mà người này chưa được báo, chạy `runNewScholarships({ userId, scholarships, simulate: true })` (bỏ điều kiện "theo dõi tạo trước học bổng"), rồi `processBatch` | số dòng mỗi mức, số mail xếp hàng |
| `simulateDeadline` | Học bổng người này đã lưu / đơn nháp có hạn sắp tới gần nhất → `generateDeadlineReminders({ userId, now: hạn − 1 ngày })` → `dispatch` → `processBatch` | học bổng đã tua, số nhắc; không có học bổng đã lưu → `skipped: 'no_saved'` (không tự lưu hộ) |
| `simulateDigest` | `weeklyDigest.sendPreview` → `processBatch` | số học bổng mỗi nhóm |
| `flushOutbox` | `processBatch({ limit: 50 })` | đã gửi / lỗi / còn chờ |

### 4.9 API sinh viên mới

| Method | Path | Body / Trả về |
|---|---|---|
| GET | `/api/notifications/preferences` | `{ deadline, filter, profile, interest, ai_consent }` |
| PUT | `/api/notifications/preferences` | Một phần `{ deadline?, filter?, profile?, interest? }` (enum kênh, `.strict()`) → bản đầy đủ. Bật `profile` khi chưa `ai_consent` → 409 `NOTIFICATION.AI_CONSENT_REQUIRED` |
| POST | `/api/notifications/:id/open` | Đặt `opened_at` + `read_at` (nếu chưa) |
| POST | `/api/notifications/:id/dismiss` | Chỉ `match_level` 2/3; đặt `dismissed_at` + `read_at`; trả 200 |

`GET /api/notifications` trả thêm `match_level`, `match_reasons`, `match_score`, `opened_at`, `dismissed_at`. Mọi route lọc theo `req.user.id`.

### 4.10 Admin (`admin/be`, đọc DB trực tiếp bằng `pg`)

- `POST /api/jobs/:job/run` nhận 4 job ở 4.8 (thay `deadlineReminders`, `scholarshipAlerts`, `digestPreview`, `all`), ghi nhật ký `job_run`.
- `GET /api/notifications/outbox?page&status&search` — danh sách `email_outbox` (không trả `html`).
- `GET /api/notifications/stats` — 30 ngày: theo mức (1/2/3/nhắc hạn) `sent`, `opened`, `dismissed`; outbox theo `status`.

## 5. Frontend

### 5.1 Web sinh viên

- **Hồ sơ → Cài đặt thông báo** (thay `notificationPreferences`): 4 dòng (Nhắc hạn · Khớp bộ lọc · Hợp hồ sơ · Có thể bạn quan tâm), mỗi dòng một nhóm nút 4 kênh; công tắc "Cho phép AI phân tích hồ sơ" giữ nguyên; dòng Hợp hồ sơ khóa và ghi lý do khi chưa đồng ý AI. Hook `useNotificationPreferences` (GET/PUT, cập nhật lạc quan, toast).
- **Chuông**: mỗi dòng có câu lý do theo mức (mục overview); mức 2/3 có nút "Không quan tâm" (gọi dismiss, ẩn dòng); bấm dòng gọi `open` rồi điều hướng như cũ.
- Bản demo GitHub Pages (`utils/demo/demoAdapter.js`) trả dữ liệu minh họa cho 2 route preferences và nhận open/dismiss.

### 5.2 Admin

- Trang Thông báo: khối **Mô phỏng** (4 nút ở 4.8, câu kết quả rõ ràng) thay `RunJobPanel`; thẻ **Hiệu quả từng mức** (stats); tab **Nhật ký gửi mail** (outbox) cạnh bảng thông báo; cột "Mức" trong bảng thông báo.

## 6. Gỡ bỏ

- `ScholarGo-api`: `services/demoJob.service.js`, `models/demo.model.js`, `utils/demoMail.js`, hằng `DEMO_*`, job `deadlineReminders/scholarshipAlerts/digestPreview` trong route jobs, test `demoJob.contract.test.js` (thay bằng test `simulation`).
- Cột `profiles.match_alerts`, `profiles.email_digest` và mọi chỗ đọc/ghi.
- `admin/fe`: `RunJobPanel`, `RUN_ALL_JOB`, `SOURCE_TEXT`, `SKIP_TEXT` cũ.

## 7. Kiểm thử

- Contract test (không DB): `notificationPipeline` (ưu tiên mức, chống trùng, ngân sách, kênh off), `interestMatch` (ngưỡng điểm, ít dữ liệu, giới hạn tuần), `forYouScore` (phai theo thời gian, điểm âm), `notificationDelivery` (instant tạo một mail/người + đặt digest_sent_at; digest/bell không mail), `emailOutbox` (thành công, thử lại có backoff, quá số lần → failed, mail_off), `weeklyDigest` (chỉ kênh digest, dedupe tuần), `notificationPreference` (mặc định, cập nhật một phần, chặn profile khi chưa đồng ý AI), `simulation` (no_saved, tua hạn), validation enum kênh.
- Sửa test cũ bị ảnh hưởng: `alertMatch`, `profileMatch`, `notification`, `weeklyDigest`, `forYou`.
- Lint + build cả 4 phần; `ciConventions`.
- Trình duyệt (dev server thật, DB `.env.local`): đổi kênh trong Hồ sơ; admin bấm 4 nút mô phỏng → chuông có lý do, "Không quan tâm" ẩn dòng, nhật ký outbox `sent`, mail tới hộp thư; 360/768/1024/1280px không cuộn ngang.
