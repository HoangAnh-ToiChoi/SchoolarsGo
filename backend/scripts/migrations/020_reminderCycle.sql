-- ============================================================
-- SCHOLARSGO — 020: nhắc hạn theo từng ngày hạn nộp
-- ============================================================
-- Trước đây mỗi (người, học bổng, mốc) chỉ nhắc một lần trọn đời: admin dời hạn hoặc học bổng gia hạn sang đợt mới
-- (cùng id) thì không nhắc lại 14/7/1 ngày cho hạn mới. Giờ khóa chống trùng có thêm ngày hạn nộp (giờ VN).
-- new_match không có hạn: deadline_day NULL, ràng buộc NULLS NOT DISTINCT (PostgreSQL 15+) để vẫn chặn trùng.
-- Chạy lại nhiều lần không lỗi.

BEGIN;

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS deadline_day DATE;

-- Nhắc hạn có sẵn gán theo hạn hiện tại của học bổng. Cột deadline là TIMESTAMP lưu ngày giờ VN nên ::date là đúng ngày
UPDATE notifications n
SET deadline_day = s.deadline::date
FROM scholarships s
WHERE n.scholarship_id = s.id
  AND n.type = 'deadline'
  AND n.deadline_day IS NULL
  AND s.deadline IS NOT NULL;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_once_per_milestone;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_once_per_deadline_milestone') THEN
    ALTER TABLE notifications
      ADD CONSTRAINT notifications_once_per_deadline_milestone
      UNIQUE NULLS NOT DISTINCT (user_id, type, scholarship_id, milestone, deadline_day);
  END IF;
END $$;

-- Chuông lấy nhắc hạn của người dùng theo khoảng ngày hạn
CREATE INDEX IF NOT EXISTS idx_notifications_user_deadline_day
  ON notifications (user_id, deadline_day) WHERE type = 'deadline';

COMMIT;
