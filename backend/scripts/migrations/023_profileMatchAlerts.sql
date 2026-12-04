-- ============================================================
-- SCHOLARSGO — 023: thông báo mức 2 (học bổng mới hợp hồ sơ) + email tóm tắt hằng tuần
-- ============================================================
-- Số 022 để dành cho migration kênh Realtime riêng tư (đang chờ ở docs/realtimeChannels/).
--   profiles.match_alerts      người dùng bật "Gợi ý học bổng mới theo hồ sơ" (mặc định tắt: phải tự bật)
--   profiles.email_digest      nhận email tóm tắt hằng tuần (mặc định bật, tắt ở trang hồ sơ)
--   notifications.match_level  1 = khớp theo dõi (bộ lọc), 2 = hợp hồ sơ (AI chấm). Dòng cũ là mức 1
--   notifications.match_reasons, match_score   lý do và điểm AI của mức 2
--   notifications.digest_sent_at               đã đưa vào email tóm tắt (NULL = chưa)
-- Chạy lại nhiều lần không lỗi.

BEGIN;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS match_alerts BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_digest BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS match_level    SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS match_reasons  JSONB,
  ADD COLUMN IF NOT EXISTS match_score    REAL,
  ADD COLUMN IF NOT EXISTS digest_sent_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_match_level_range') THEN
    ALTER TABLE notifications ADD CONSTRAINT notifications_match_level_range CHECK (match_level IN (1, 2));
  END IF;
END $$;

-- Job mức 2 lấy hồ sơ đã bật
CREATE INDEX IF NOT EXISTS idx_profiles_match_alerts ON profiles (user_id) WHERE match_alerts;

-- Job email tóm tắt lấy thông báo học bổng mới chưa gửi trong 7 ngày
CREATE INDEX IF NOT EXISTS idx_notifications_digest_pending
  ON notifications (created_at)
  WHERE type = 'new_match' AND digest_sent_at IS NULL;

COMMIT;
