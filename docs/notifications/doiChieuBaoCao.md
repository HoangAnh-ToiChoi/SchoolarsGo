# Cron trên Supabase và thuật toán: ghi chú để đối chiếu báo cáo

Ghi ngày 26/12/2026, theo code và database đang chạy. Số mục báo cáo lấy từ `DACN_NguyenVanToan.docx` (bản 26/12). Báo cáo **chưa sửa**, chờ phần AI xong rồi sửa một lần. Lúc sửa, mở lại các file ở mục 4 để so, vì code có thể đã đổi.

## 1. Đã cấu hình gì để cron chạy

Server Render gói miễn phí ngủ khi vắng khách, nên lịch đặt trong backend có thể lỡ giờ. Supabase giữ lịch và gọi backend dậy làm việc.

```
pg_cron đến giờ → hàm backend_cron lấy địa chỉ và khóa trong Vault
→ pg_net gọi POST /api/jobs/cron/<việc> kèm header x-job-key
→ backend kiểm khóa, chạy việc, xếp mail vào email_outbox → Brevo gửi
```

### Trên Supabase

| Phần | Cấu hình | Để làm gì |
|---|---|---|
| Extension `pg_cron` | 1.6.4, giờ GMT | Giữ lịch |
| Extension `pg_net` | 0.20.4, giữ phản hồi ít nhất 6 giờ | Gọi HTTP từ database |
| Vault | Hai khóa `backend_url`, `job_trigger_key` | Cất địa chỉ và khóa, không ghi trong code. Thiếu một khóa thì không việc nào gọi backend |
| Schema `backend_cron` | 5 hàm `secret`, `wake`, `run`, `run_until_done`, `run_mail_queue`; bảng `last_calls` | Đánh thức, gọi việc, gọi lại khi lỗi. Người dùng không gọi được qua API |

Migration `035_backendCron.sql` tạo phần này, áp dụng lúc 4:35 ngày 26/12/2026. Hai khóa trong Vault phải thêm bằng tay.

### Trên backend (Render)

| Biến | Giá trị |
|---|---|
| `JOB_TRIGGER_KEY` | Từ 32 ký tự, trùng khóa `job_trigger_key` trong Vault. Sai khóa thì API trả 404 |
| `IN_APP_CRON` | `false`, để lịch trong backend không chạy trùng với Supabase. Chưa mở Render kiểm tra lại giá trị này |

### Bảy lịch đang bật

| Giờ Việt Nam | Tên | Lịch gốc (UTC) | Việc |
|---|---|---|---|
| 7:50–7:59, mỗi phút | `backend-wake` | `50-59 0 * * *` | Đánh thức server |
| 8:00 Chủ nhật, gọi lại tới 10:50 | `backend-sunday` | `*/10 1-3 * * 0` | Báo học bổng mới, mời quay lại, gửi mail |
| 8:00 thứ Hai đến thứ Bảy, gọi lại tới 10:50 | `backend-comeback` | `*/10 1-3 * * 1-6` | Mời quay lại, gửi mail |
| 2:00 mỗi ngày, gọi lại tới 6:50 | `backend-deadline` | `*/10 19-23 * * *` | Kiểm tra nhắc hạn, mail hẹn 8:00 |
| 3:10 mỗi ngày, gọi lại tới 5:50 | `backend-cleanup` | `10-59/10 20-22 * * *` | Dọn dữ liệu cũ |
| Mỗi 5 phút | `backend-mail` | `*/5 * * * *` | Có mail đến hạn mới gọi backend |
| 4:00 mỗi ngày | `cron-log-cleanup` | `0 21 * * *` | Xóa nhật ký cron cũ hơn 30 ngày (migration `037_cronLogCleanup.sql`) |

Các việc 2:00, 3:10 và 8:00 được gọi lại mỗi 10 phút tới khi backend trả 200. Gọi lại không gửi trùng, vì `notifications` và `email_outbox` có ràng buộc `UNIQUE`.

`cron-log-cleanup` được bật bằng cách chạy thẳng câu SQL, nên `schema_migrations` chưa ghi 037. Lần `npm run migrate` tới sẽ chạy lại file này và ghi đè đúng lịch đó.

### Lượt dọn 3:10 làm gì

| Dữ liệu | Khi nào | Cách xử lý |
|---|---|---|
| Học bổng quá hạn | Qua hạn nộp | Tắt, không xóa |
| Phiên đăng nhập | Hết hạn, hoặc thu hồi quá 7 ngày | Xóa, giữ lại lần dùng cuối ở `users.last_seen_at` |
| Lượt xem, lượt tìm | Quá 30 ngày | Xóa |
| Mail đã gửi hoặc hỏng hẳn | Quá 90 ngày | Xóa |
| Thông báo của học bổng đã đóng | Quá 90 ngày | Xóa |
| Tài khoản đăng ký rồi bỏ dở | Link xác minh hết hạn quá 30 ngày | Tắt, không xóa |

### Bằng chứng đã chạy

Số liệu ngày 26/12/2026, lấy từ `cron.job_run_details` và `net._http_response`:

- Nhắc hạn và dọn đêm chạy lúc 4:40, backend trả 200. Hai việc trễ hơn giờ đặt vì lịch được cài lúc 4:35.
- Đánh thức server đủ 10 lần, từ 7:50 tới 7:59.
- Mời quay lại chạy đúng 8:00, backend trả 200.
- Tới 22:50 không lượt nào lỗi.

**Chưa có bằng chứng:** chưa mail nào do lịch tự gửi tới người dùng, vì các lượt trên không tạo mail mới. Lượt Chủ nhật đầu tiên là 8:00 ngày 27/12. Mail đã nhận ngày 26/12 đều từ nút mô phỏng, có nhãn `[Test]`.

Lấy số liệu mới trước khi viết vào báo cáo:

```sql
-- Mỗi lịch đã chạy bao nhiêu lượt, có lỗi không
SELECT j.jobname, d.status, count(*) AS so_luot, max(d.start_time) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS lan_cuoi
FROM cron.job j JOIN cron.job_run_details d ON d.jobid = j.jobid
GROUP BY 1, 2 ORDER BY 1;

-- Mail thật do lịch gửi (bỏ mail mô phỏng)
SELECT kind, status, count(*), max(sent_at) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS lan_cuoi
FROM email_outbox WHERE subject NOT LIKE '[Test]%' GROUP BY 1, 2;
```

`status` trong câu đầu chỉ cho biết Supabase đã gửi lệnh. Muốn biết backend làm xong chưa thì xem `status_code` ở `net._http_response`. Mail trước 26/12 chưa gắn nhãn `[Test]` nên câu thứ hai có thể đếm lẫn mail bấm thử.

## 2. Thuật toán đã làm

### 2.1. Điểm hành vi (dùng chung cho 2.2 và 2.3)

| Hành động | Điểm |
|---|---|
| Xem chi tiết, tìm kiếm | 1 |
| Lưu | 3 |
| Tạo đơn | 5 |
| "Không quan tâm" | −3 |

Chỉ tính 30 ngày. Điểm sau t ngày = điểm gốc × 0,5^(t/7). Điểm âm chỉ kéo giá trị của học bổng đó xuống, không trừ vào tổng điểm.

### 2.2. Trang Khám phá: xếp học bổng hợp nhất lên đầu

Áp dụng cho người đã đăng nhập, tối đa 10 học bổng.

```
Tỉ lệ hành vi = 60% × min(1, tổng điểm / 10)
Điểm = (1 − tỉ lệ hành vi) × điểm nền + tỉ lệ hành vi × điểm hành vi
```

| Phần | Cách tính |
|---|---|
| Điểm nền, chưa có CV | Nước 40%, ngành 40%, bậc 20% theo mục tiêu đã khai |
| Điểm nền, có CV | 70% điểm CV (lĩnh vực 60%, kỹ năng 40%) + 30% điểm theo mục tiêu |
| Điểm hành vi | Nước 35%, mức tài trợ 25%, trường 20%, bậc và ngành 20% |
| Chỉnh trọng số hành vi | Trọng số × (0,5 + độ tập trung), rồi chia lại cho tổng bằng 1. Chỉ xem học bổng Nhật thì nhóm "nước" nặng lên |
| Chưa có CV lẫn mục tiêu | Hành vi chiếm 100% |

Trước khi chấm, bỏ học bổng đã lưu, đã có đơn hoặc chắc chắn không đủ điều kiện. Điểm dưới 0,05 thì không đưa lên đầu.

Ví dụ hồ sơ khai Đức, Computer Science, thạc sĩ; hành vi 11 điểm, đều là học bổng IT toàn phần ở Nhật. Tỉ lệ hành vi chạm trần 60%. Học bổng Nhật, đúng ngành, đúng bậc, toàn phần, trường chưa xem:

- Điểm nền: 0 + 0,4 + 0,2 = 0,6.
- Điểm hành vi: khoảng 0,81.
- Điểm cuối: 0,6 × 40% + 0,81 × 60% ≈ **0,73**.

### 2.3. Mail mời quay lại: luật 10 tiêu chí

Không dùng công thức 60/40 và không dùng AI. Luật đầy đủ và ví dụ ở [`banChot.md`](banChot.md).

1. Tìm người vắng đủ 3 ngày, rồi đủ 14 ngày. Hai mail cách nhau ít nhất 7 ngày, vắng tới 30 ngày thì thôi.
2. Tổng hành vi từ 5 điểm, tính tới **lần cuối dùng web**. Trong lúc vắng điểm không giảm thêm.
3. Bỏ học bổng đã báo, đã xem trong 30 ngày, đã lưu, đã có đơn, còn dưới 7 ngày tới hạn, hoặc chắc chắn trượt bậc học, GPA, IELTS, quốc tịch hay tuổi.
4. Khớp ít nhất 3/5 thói quen **và** 2/5 hồ sơ. Có ít mục hơn thì cần quá nửa số thói quen đang có và một nửa số mục hồ sơ đã khai. Học bổng trống ngành hoặc không rõ nước thì bỏ qua mục đó, nhưng vẫn cần ít nhất 2 thói quen khớp.
5. Lấy tối đa 3 học bổng khớp nhiều nhất. Bằng nhau thì ưu tiên cái khớp thói quen nhiều hơn.

### 2.4. Hai loại mail còn lại

- **Nhắc hạn:** học bổng đã lưu hoặc đơn nháp, ở mốc 7 ngày và 1 ngày. Kiểm tra lúc 2:00, gửi lúc 8:00.
- **Học bổng mới, 8:00 Chủ nhật:** mức 1 khớp mọi tiêu chí của bộ lọc đang theo dõi. Mức 2 qua điều kiện cứng rồi AI chấm từ 0,35. Tối đa 10 học bổng mỗi tuần, trong đó mức 2 tối đa 5.

### 2.5. Trang Gợi ý cho tôi

Điểm = 45% điểm theo luật + 55% điểm so chữ. Người dùng đồng ý dùng AI và dịch vụ đang chạy thì AI chấm lại tối đa 200 học bổng đầu bảng. AI lỗi thì giữ điểm theo luật. Trang này không dùng hành vi. **Phần AI còn đang làm, đối chiếu lại sau.**

## 3. Báo cáo cần sửa gì

### Phần cron

| Chỗ trong báo cáo | Đang ghi | Cần sửa |
|---|---|---|
| Mục công nghệ, Bảng 2.2 | Supabase lưu dữ liệu, tệp, tín hiệu thời gian thực | Thêm `pg_cron` giữ lịch và `pg_net` gọi backend |
| Mục 2.8.1, đoạn "Các luồng tự chạy…" | Chạy nhờ thư viện node-cron | Máy phát triển dùng node-cron. Trên máy chủ thật, Supabase giữ lịch và gọi backend |
| Mục gửi tin qua chuông và email | Mỗi phút lấy thư đến giờ ra gửi | Máy chủ thật kiểm tra mỗi 5 phút. Mỗi phút chỉ đúng khi chạy lịch trong backend |
| Cùng mục, đoạn về chạy lại | Chạy lại không gửi trùng | Thêm: backend chưa trả 200 thì Supabase gọi lại mỗi 10 phút |
| Mục Cài đặt hệ thống, đoạn về Render ngủ | "Chưa bật trên máy chủ thật" | **Sai so với hiện tại.** Đã bật từ 26/12/2026. Thêm bảng bảy lịch, khóa trong Vault và header `x-job-key` |
| Mục Đánh giá kết quả, hạn chế thứ nhất | Email chưa chạy theo lịch trên máy chủ thật | Sửa theo số liệu mới. Nếu vẫn chưa có mail thật thì ghi: lịch đã chạy, chưa có mail nào do lịch gửi |

Báo cáo chưa nhắc tới lượt dọn dữ liệu 3:10 và lượt dọn nhật ký 4:00. Có thể thêm cùng bảng lịch.

### Phần thuật toán

| Nội dung | Tình trạng |
|---|---|
| Mail mời quay lại (mức 3) | Đã khớp với code: 5 điểm, 3/5 và 2/5, mốc 3 và 14 ngày, điểm giữ nguyên lúc vắng |
| Xếp học bổng ở trang Khám phá (mục 2.2 ở trên) | **Báo cáo chưa có.** Quyết định có thêm không. Nếu thêm, nói rõ công thức 60/40 chỉ dùng ở trang này |
| Trang Gợi ý, dịch vụ xếp hạng | Đợi phần AI xong rồi đối chiếu |
| Số kiểm thử tự động (đang ghi 1.404) | Chạy lại và lấy số mới lúc chốt báo cáo |

## 4. Xem ở đâu khi đối chiếu

| Việc | File |
|---|---|
| Lịch và hàm trên Supabase | [`035_backendCron.sql`](../../ScholarGo-api/scripts/migrations/035_backendCron.sql), [`037_cronLogCleanup.sql`](../../ScholarGo-api/scripts/migrations/037_cronLogCleanup.sql) |
| Mỗi việc cron chạy những bước nào | [`cronTasks.js`](../../ScholarGo-api/src/jobs/cronTasks.js) |
| Kiểm khóa `x-job-key` | [`requireJobKey.js`](../../ScholarGo-api/src/middlewares/requireJobKey.js) |
| Điểm hành vi, trọng số trang Khám phá | [`forYou.js`](../../ScholarGo-api/src/constants/forYou.js), [`forYouScore.service.js`](../../ScholarGo-api/src/services/forYou/forYouScore.service.js) |
| Mốc của ba loại mail | [`notificationMatching.js`](../../ScholarGo-api/src/constants/notificationMatching.js) |
| Luật 10 tiêu chí | [`comebackMatch.service.js`](../../ScholarGo-api/src/services/notification/comebackMatch.service.js) |
| Trang Gợi ý | [`recommend.service.js`](../../ScholarGo-api/src/services/recommend/recommend.service.js), [`recommendMatch.service.js`](../../ScholarGo-api/src/services/recommend/recommendMatch.service.js) |
| Cách bật, tắt cron | [`release.md`](../release.md) |

Xem lịch và lịch sử chạy: Supabase → Integrations → Cron → Jobs → History.
