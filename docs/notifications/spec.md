# Spec: thông báo

Bản đọc nhanh: [`overview.md`](overview.md). Code lệch file này thì sửa file này cùng lúc với code.

## 1. Lịch chạy

Tất cả nằm trong `src/jobs/notificationJobs.js`, giờ Việt Nam. Production (Render free) đặt `IN_APP_CRON=false`: Supabase (`035_backendCron.sql`) gọi cùng các hàm này qua `POST /api/jobs/cron/:task` (`src/jobs/cronTasks.js`), hàng đợi mail kiểm mỗi 5 phút và gửi ngay sau lượt 8:00.

| Cron | Việc | Gọi |
|---|---|---|
| `0 2 * * *` | Kiểm tra nhắc hạn, xếp mail hẹn gửi 8:00 cùng ngày (`DEADLINE_MAIL_TIME`) | `deadlineReminderService.run({ sendAt })` |
| `0 8 * * 0` | Báo học bổng mới (mức 1 + 2), xong rồi mời quay lại | `newScholarshipService.run()` → `comebackService.run()` |
| `0 8 * * 1-6` | Mời quay lại (mức 3) | `comebackService.run()` |
| `* * * * *` | Gửi hàng đợi mail | `mailService.sendQueued()` |

Dọn mỗi đêm (`jobs/dataCleanupJob.js`, số ngày ở `constants/cleanup.js`): mail đã gửi / bỏ hẳn quá 90 ngày; thông báo quá 90 ngày của học bổng **đã đóng**. Thông báo của học bổng còn mở giữ lại vì là dấu chống báo trùng.

Kéo học bổng (Chủ nhật 2:00, tăng dần mỗi 2 giờ, nút admin) **không** tạo thông báo. Học bổng mới giữ `alerts_checked_at = NULL` tới lượt Chủ nhật 8:00.

## 2. Tổ chức file

```
ScholarGo-api/src/
  jobs/notificationJobs.js            mọi lịch của thông báo
  controllers/notification/           notification · unsubscribe
  services/notification/
    newScholarship.service.js         luồng Chủ nhật: gọi mức 1, mức 2, cắt trần tuần, ghi chuông, xếp mail
    filterMatch.service.js            mức 1: tìm người có bộ lọc khớp
    profileMatch.service.js           mức 2: luật cứng rồi AI chấm
    deadlineReminder.service.js       luồng nhắc hạn
    comeback.service.js               luồng mời quay lại (mức 3)
    comebackMatch.service.js          luật 10 tiêu chí của mức 3
    mail.service.js                   xếp mail vào hàng đợi, gửi hàng đợi
    preference.service.js             kênh người dùng chọn, link hủy
    notification.service.js           chuông: đọc, đánh dấu, mở, "Không quan tâm"
    simulation.service.js             nút mô phỏng của admin
  models/notification/                notification · match · comeback · mail · preference
  validations/notification/           notification.validation
  constants/                          để phẳng: notification · notificationPreference · notificationMatching · notificationMail · notificationSimulation
  utils/notification/                 mailContent · mailLayout · reason · unsubscribeToken · unsubscribePage
```

Bộ lọc theo dõi (`alert.*`), xét điều kiện (`eligibility.service`), gọi AI (`rankClient`), điểm "Dành cho bạn" (`forYou*.service`) là tính năng riêng, thông báo chỉ gọi lại.

## 3. Dữ liệu

Bảng tạo ở migration 033, sửa ở `034_weeklyNotifications.sql`. Cột đầy đủ: `docs/database.md`.

- **`notification_preferences`**: `deadline`, `filter`, `profile`, `interest`, mỗi cột `instant` (mail + chuông) · `bell` (chỉ chuông) · `off` (không tạo). Không có dòng thì dùng `DEFAULT_PREFERENCES`: `profile` là `off`, còn lại `instant`.
- **`notifications`**: `type` = `deadline` / `new_match`; `match_level` 1 bộ lọc, 2 hồ sơ, 3 mời quay lại; `mailed_at` = đã xếp mail (NULL = chưa); `opened_at`, `dismissed_at`.
- **`email_outbox`**: hàng đợi mail; `kind` = `deadline` / `new_match` / `comeback`.

Migration 034 chuyển kênh `digest` cũ thành `instant`, đổi `digest_sent_at` thành `mailed_at` và coi thông báo cũ là đã gửi mail để không gửi dồn. **Chạy 034 ngay trước khi deploy code này**: code đọc cột `mailed_at`.

## 4. Hằng số

| Hằng | Giá trị | File trong `constants/` |
|---|---|---|
| `REMIND_DAYS` (`utils/deadline.js`) | 1, 7 ngày | – |
| `NOTIFY_WEEKLY_BUDGET` | 10 thông báo mức 1 + 2 mỗi người mỗi tuần (từ 0h thứ Hai) | `notificationMatching.js` |
| `PROFILE_MATCH_THRESHOLD` | 0.35, điểm xếp hạng tạm, không phải phần trăm | nt |
| `PROFILE_MATCH_WEEKLY_LIMIT` | 5 mỗi người mỗi tuần | nt |
| `COMEBACK_AFTER_DAYS` / `COMEBACK_SECOND_AFTER_DAYS` / `COMEBACK_STOP_AFTER_DAYS` | mốc 1 vắng 3 ngày / mốc 2 vắng 14 ngày / quá 30 ngày thì thôi | nt |
| `COMEBACK_GAP_DAYS` | hai mail cách nhau ít nhất 7 ngày | nt |
| `COMEBACK_MAX_SCHOLARSHIPS` | 3 mỗi mail | nt |
| `COMEBACK_HABIT_MIN` / `COMEBACK_PROFILE_MIN` / `COMEBACK_MIN_POINTS` | khớp 3/5 thói quen / 2/5 hồ sơ / 5 điểm hành vi | nt |
| `COMEBACK_MIN_DAYS_LEFT` / `COMEBACK_RESEND_DAYS` | học bổng còn ít nhất 7 ngày / gửi bù mail trong 2 ngày | nt |
| `OUTBOX_MAX_ATTEMPTS`, `OUTBOX_BACKOFF_MINUTES` | 5 lần, chờ 1 / 5 / 30 / 120 phút | `notificationMail.js` |

## 5. Ba luồng

### 5.1 Học bổng mới: `NewScholarshipService`

1. `run()` lấy học bổng đang mở có `alerts_checked_at IS NULL`. Không có thì dừng.
2. `notify()` đọc lịch sử: cặp người–học bổng đã báo, số thông báo mỗi người tuần này.
3. Mức 1, `filterMatchService.find()`: khớp mọi tiêu chí (`utils/scholarship/scholarshipFilter.js`), học bổng thêm sau `enabled_at` của bộ lọc. Nhiều bộ lọc cùng khớp thì ghi theo bộ lọc tạo trước. Bỏ cặp đã báo và người tắt kênh `filter`.
4. Mức 2, `profileMatchService.find()`: chỉ người bật kênh `profile` và có `ai_consent`; bỏ cặp vừa báo ở mức 1.
   - Cửa 1: `eligibilityService.evaluate()` trả `ineligible` (chắc chắn trượt) thì loại; `unknown` đi tiếp.
   - Cửa 2: `rankClient.rank()`, giữ điểm ≥ ngưỡng, tối đa phần còn lại của 5 mỗi tuần.
   - AI lỗi: dừng mức 2, giữ dòng đã chấm xong, trả `aiFailed: true`. Mức 1 không bị ảnh hưởng.
5. Cắt theo trần 10 mỗi tuần, mức 1 đứng trước.
6. Ghi `notifications` (trùng thì DB bỏ qua), xếp **một** mail mỗi người, rồi mới đánh dấu `alerts_checked_at`. Sập giữa chừng thì lượt sau xét lại, không báo trùng.

### 5.2 Nhắc hạn: `DeadlineReminderService`

- `#findDue()` tính lại từ trạng thái hiện tại: học bổng đã lưu, đơn nháp, còn 0–7 ngày. Có đơn đã nộp thì thôi nhắc. Còn 2–7 ngày thuộc mốc 7, còn 0–1 ngày thuộc mốc 1.
- Ghi chuông và gửi mail tách rời. `refreshForUser()` (lúc lưu / tạo đơn) và `listForUser()` (mở chuông) chỉ ghi chuông. `run()` gửi mail cho mọi mốc hiện tại có `mailed_at IS NULL`. Vì vậy mở chuông trước giờ job chạy không làm mất mail.
- Mail xếp lúc 2:00, gửi lúc 8:00: nộp đơn hay bỏ lưu trong khoảng này thì mail đã xếp vẫn gửi.
- Còn 1 ngày thì chỉ gửi mốc 1, không gửi bù mốc 7. Dời hạn thì nhắc lại theo hạn mới (`deadline_day`).

### 5.3 Mời quay lại: `ComebackService`

- Người được xét (`findInactiveUsers`): lần dùng gần nhất cách đây từ 3 tới 30 ngày, tài khoản còn hoạt động. Có hai mốc, vắng đủ 3 và đủ 14 ngày: chưa nhận mức 3 nào từ mốc gần nhất đã qua, và không nhận mức 3 nào trong 7 ngày qua. Chưa có học bổng hợp thì hôm sau xét lại. Vừa vắng gần nhất đứng trước, tối đa 200 người mỗi lượt.
- Lần dùng gần nhất = mốc mới hơn giữa `max(user_sessions.last_used_at)` (tính cả phiên đã thu hồi) và `users.last_seen_at`. Phiên hết hạn sau 7 ngày bị job đêm xóa; câu xóa (`sessionModel.deleteOld`) chép luôn `last_used_at` sang `users.last_seen_at`. **Chạy migration 036 trước khi deploy code này.** Phiên đã bị xóa trước đó thì không khôi phục được, người đó được xét lại sau lần đăng nhập kế tiếp.
- Điểm hành vi tính tới lúc rời web (`buildUserContext(…, { scoredAt })`), điều kiện tuổi và hạn nộp vẫn tính theo hôm nay.
- Gửi bù trước tiên: dòng mức 3 ghi trong 2 ngày qua có `mailed_at IS NULL` (`findUnmailedComebacks`) được xếp mail lại. Người chọn `bell` bị `queue()` bỏ qua; mail đã xếp mà chưa kịp đánh dấu thì trùng `dedupe_key` nên không gửi hai lần.
- So mọi học bổng đang mở, còn ít nhất 7 ngày tới hạn hoặc chưa rõ hạn, bằng `comebackMatchService.match()` (10 tiêu chí: 5 thói quen, 5 hồ sơ), xếp theo tổng tiêu chí khớp rồi tới số thói quen khớp; bỏ học bổng đã báo, đã mở xem trong 30 ngày, đã lưu, đã có đơn, chắc chắn trượt điều kiện.
- Không đủ 5 điểm hành vi, hoặc không học bổng nào khớp đủ (thói quen 3/5 và hồ sơ 2/5; thói quen chưa đủ 5 mục thì quá nửa số mục đang có; khai ít thì một nửa số đã khai, chưa khai thì chỉ xét thói quen; học bổng trống ngành hoặc không rõ nước thì bỏ qua mục đó, sàn 2 thói quen): không ghi, không gửi. Hôm sau xét lại.
- Mức 3 không tính vào trần 10 mỗi tuần, vì đã có giới hạn riêng.

## 6. Mail: `MailService`

- Tiêu đề cố định theo `kind` (`MAIL_SUBJECT`): `new_match` "Học bổng mới" · `deadline` "Học bổng sắp tới hạn" · `comeback` "Học bổng bạn có thể quan tâm".
- `queue(kind, rows, now, { sendAt, isTest })`: giữ dòng có kênh `instant`, gộp theo người thành một mail, ghi `email_outbox` với `dedupe_key`, đặt `mailed_at`. Có `sendAt` thì ghi vào `next_attempt_at`, worker tới giờ đó mới lấy ra gửi.
- `sendQueued()`: RPC `claim_email_outbox` lấy mail đến hạn (`FOR UPDATE SKIP LOCKED`), gửi, lỗi thì hẹn lại. Chưa cấu hình mail thì giữ nguyên hàng đợi và trả `skipped: 'mail_off'`.
- Mail `new_match` và `comeback` có link hủy `/api/notifications/unsubscribe` cùng header `List-Unsubscribe`. Link trong mail cũ (`/api/digest/unsubscribe`) vẫn chạy. Hủy = chuyển `filter`, `profile`, `interest` từ `instant` sang `bell`. Mail `deadline` không có link hủy.

## 7. API

Chi tiết ở `docs/api.md`, mục Notifications. Mọi route của người dùng lọc theo `req.user.id`.

Job gọi từ admin, `POST /api/jobs/<job>`, khóa `x-job-key`, body `{ userId }`:

| job | Làm gì | Trả về |
|---|---|---|
| `simulateSunday` | Tối đa 50 học bổng đang mở chưa báo người này, chạy `notify()`; không tính thông báo đã nhận trong tuần, mỗi lượt tối đa 10 | `candidates, filter, profile, mailed, cut, aiFailed, filterSkipped, profileSkipped, skipped` |
| `simulateDeadline` | Học bổng đã lưu / đơn nháp có hạn gần nhất chưa gửi mail mốc 1 ngày, chạy `run()` tại ngày hạn − 1 | `created, mailed, deadline, simulatedDay, visibleInBell, skipped` |
| `simulateComeback` | `comebackService.runForUser()`; cùng luật chọn với lịch thật, không học bổng nào khớp đủ thì không gửi; khớp đủ nhưng đã báo hết thì gửi lại, trả thêm `repeated` | `created, mailed, skipped` |
| `flushOutbox` | `sendQueued()` cho **mọi** mail đang chờ | `claimed, sent, retried, failed, skipped` |

- Mail mô phỏng có nhãn `[Test]`. `simulateSunday` xét học bổng khớp bộ lọc trước; khớp nhưng đã báo hết thì gửi lại chính chúng, trả thêm `repeated`; `simulateDeadline` nhắc hết rồi thì gửi lại cái hạn gần nhất. Riêng `simulateSunday` và `simulateDeadline`: luồng thật không ra mail (kể cả vì kênh tắt / chỉ chuông) thì `mailService.queueSample()` gửi 5 học bổng đang mở bốc ngẫu nhiên (`SIMULATION_SAMPLE_SIZE`), trả thêm `sampled`; không ghi thông báo.
- `all` (admin/be) chạy lần lượt cả ba; bước nào lỗi thì trả `skipped: 'failed'`, hai bước còn lại vẫn chạy.
- Ba mô phỏng chỉ ghi cho `userId`, không đánh dấu `alerts_checked_at`, và xếp mail vào hàng đợi rồi gọi `mailService.sendSoon()` gửi nền ngay, không chờ lượt mỗi phút.
- `skipped`: `channel_off` · `no_alert` · `no_consent` · `ai_off` · `ai_error` · `budget` · `no_match` · `no_new` · `no_saved` · `already` · `few_points` · `mail_off`. Câu hiển thị ở `admin/fe/src/pages/notifications/constants`.
- Mô phỏng nhắc hạn ghi thật mốc 1 ngày của học bổng đó, nên admin sẽ không được nhắc lại mốc này khi tới hạn thật.

## 8. Test

`ScholarGo-api/tests/contracts/`: `alertMatch` (luồng Chủ nhật, mức 1), `profileMatch` (mức 2), `reminderCycle`, `reminderTriggers`, `notification`, `notificationModel` (nhắc hạn, chuông), `notificationPipeline` (mail, kênh, link hủy, mời quay lại), `simulation`. Trên DB thật: `tests/integration/alerts.test.js`, `reminders.test.js` (cần Supabase local, `docs/lab.md`).
