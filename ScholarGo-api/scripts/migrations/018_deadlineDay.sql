-- ============================================================
-- SCHOLARSGO — 018: hạn nộp là NGÀY lịch giờ VN
-- ============================================================
-- Luật (backend/src/utils/deadline.js): "hạn 10/12" = còn nhận đơn tới hết 23:59 ngày 10/12 giờ VN, bất kể nguồn.
-- Cột deadline (TIMESTAMP không múi giờ) lưu dạng chuẩn 'YYYY-MM-DD 00:00:00' = ngày VN đó; còn mở khi ngày hạn >= hôm nay VN.
-- Trước migration này mỗi nơi ghi một kiểu, file này đưa dữ liệu cũ về dạng chuẩn:
--   · kéo về trên máy UTC: Date.UTC(ngày D, 23:59:59) ghi nguyên  → 'D 23:59:59'           → D
--   · kéo về trên máy +7: node-pg ghi Date theo giờ máy            → 'D+1 06:59:59'         → D
--   · admin nhập trước R25: ISO "D-1T17:00:00Z" (0h ngày D giờ VN) bị Postgres bỏ múi giờ → 'D-1 17:00:00' → D
--   · giờ lẻ khác (nhập tay qua API / SQL): coi là giờ VN, giữ ngày, đưa về 00:00
--   · đã là 00:00: giữ nguyên
-- Chạy lại nhiều lần không lỗi, không đổi gì thêm: mọi bước chỉ chọn dòng có giờ khác 00:00, bước cuối đưa hết về 00:00.

BEGIN;

-- 06:59:59 chỉ do lượt kéo chạy trên máy +7 (dòng kéo về có source_url); dòng nhập tay giờ này rơi vào bước chung
UPDATE scholarships
   SET deadline = date_trunc('day', deadline) - INTERVAL '1 day'
 WHERE source_url IS NOT NULL
   AND date_trunc('second', deadline)::time = '06:59:59';

-- 17:00:00 chỉ do form admin cũ (dòng nhập tay không có source_url); lượt kéo không bao giờ ghi giờ này
UPDATE scholarships
   SET deadline = date_trunc('day', deadline) + INTERVAL '1 day'
 WHERE source_url IS NULL
   AND date_trunc('second', deadline)::time = '17:00:00';

-- Còn lại (23:59:59 của máy UTC, giờ lẻ khác): giữ ngày, về 00:00
UPDATE scholarships
   SET deadline = date_trunc('day', deadline)
 WHERE deadline <> date_trunc('day', deadline);

-- Bật lại học bổng bị tắt khi ngày hạn VN chưa hết (so thời điểm UTC cũ và dạng lưu lệch ngày có thể tắt sớm).
-- Chỉ bật khi chắc chắn việc tắt là do hết hạn, không phải do người:
--   · admin_locked_at IS NULL: admin ẩn / sửa luôn đặt cột này (014), dòng admin ẩn không bao giờ bị bật lại;
--   · dòng kéo về (source_url): is_active chỉ tính từ hạn nộp, lượt kéo sau cũng đặt đúng như vậy;
--   · dòng nhập tay: chỉ khi updated_at > created_at, tức có tiến trình đã tắt nó sau khi tạo (cron hết hạn).
--     Dòng admin tạo sẵn ở trạng thái tắt chưa từng được cập nhật (sửa / ẩn đều đặt admin_locked_at) nên không bị bật.
UPDATE scholarships
   SET is_active = true, updated_at = now()
 WHERE is_active = false
   AND admin_locked_at IS NULL
   AND deadline >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
   AND (source_url IS NOT NULL OR updated_at > created_at);

COMMIT;
