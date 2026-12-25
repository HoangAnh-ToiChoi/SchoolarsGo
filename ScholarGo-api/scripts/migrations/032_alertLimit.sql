-- ============================================================
-- SCHOLARSGO — 032: người dùng tự chọn số bộ lọc theo dõi tối đa (1 / 3 / 5)
-- ============================================================
--   profiles.alert_limit   giới hạn theo dõi của người dùng, mặc định 5 (bằng mức trần cũ).
--   Theo dõi thêm khi đã đủ: backend xóa theo dõi cũ nhất. Hạ giới hạn: xóa ngay theo dõi cũ nhất cho vừa.
--   Trigger limit_scholarship_alerts (migration 017) vẫn chặn quá 5 làm trần cứng.
-- Chạy lại nhiều lần không lỗi.

BEGIN;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS alert_limit SMALLINT NOT NULL DEFAULT 5;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_alert_limit_options') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_alert_limit_options CHECK (alert_limit IN (1, 3, 5));
  END IF;
END $$;

COMMIT;
