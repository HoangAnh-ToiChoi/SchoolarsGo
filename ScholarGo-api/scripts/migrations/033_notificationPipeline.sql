-- ============================================================
-- SCHOLARSGO — 033: hệ thống thông báo một luồng (docs/notifications/spec.md)
-- ============================================================
--   notification_preferences   kênh của từng loại thông báo: instant (chuông + mail ngay) · digest (chuông + mail thứ Hai)
--                              · bell (chỉ chuông) · off. Thay profiles.match_alerts và profiles.email_digest (xóa sau backfill)
--   notifications              match_level thêm 3 (thói quen xem), opened_at (bấm mở), dismissed_at ("Không quan tâm")
--   email_outbox               hàng đợi mail: ghi trước, worker gửi sau, lỗi thì thử lại (outbox pattern)
--   claim_email_outbox(n)      lấy n mail đến hạn gửi, khóa dòng (SKIP LOCKED) để nhiều server không gửi trùng
-- Chạy lại nhiều lần không lỗi.

BEGIN;

-- ---------- notification_preferences ----------
CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  deadline   VARCHAR(10) NOT NULL DEFAULT 'instant',
  filter     VARCHAR(10) NOT NULL DEFAULT 'digest',
  profile    VARCHAR(10) NOT NULL DEFAULT 'off',
  interest   VARCHAR(10) NOT NULL DEFAULT 'digest',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notification_preferences_channels') THEN
    ALTER TABLE notification_preferences ADD CONSTRAINT notification_preferences_channels CHECK (
      deadline IN ('instant', 'digest', 'bell', 'off') AND filter IN ('instant', 'digest', 'bell', 'off')
      AND profile IN ('instant', 'digest', 'bell', 'off') AND interest IN ('instant', 'digest', 'bell', 'off')
    );
  END IF;
END $$;

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

-- Backfill từ hai cột cũ (chỉ khi cột còn tồn tại: lần chạy thứ hai cột đã bị xóa)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'email_digest') THEN
    INSERT INTO notification_preferences (user_id, filter, profile, interest)
    SELECT user_id,
           CASE WHEN email_digest THEN 'digest' ELSE 'bell' END,
           CASE WHEN NOT match_alerts THEN 'off' WHEN email_digest THEN 'digest' ELSE 'bell' END,
           CASE WHEN email_digest THEN 'digest' ELSE 'bell' END
    FROM profiles
    WHERE match_alerts OR NOT email_digest
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
END $$;

DROP INDEX IF EXISTS idx_profiles_match_alerts;
ALTER TABLE profiles DROP COLUMN IF EXISTS match_alerts, DROP COLUMN IF EXISTS email_digest;

-- ---------- notifications ----------
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS opened_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS dismissed_at TIMESTAMPTZ;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_match_level_range;
ALTER TABLE notifications ADD CONSTRAINT notifications_match_level_range CHECK (match_level IN (1, 2, 3));

-- Bộ chấm điểm đọc "Không quan tâm" của từng người làm tín hiệu âm
CREATE INDEX IF NOT EXISTS idx_notifications_dismissed
  ON notifications (user_id, dismissed_at) WHERE dismissed_at IS NOT NULL;

-- ---------- email_outbox ----------
CREATE TABLE IF NOT EXISTS email_outbox (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind            VARCHAR(10) NOT NULL CHECK (kind IN ('instant', 'digest')),
  to_email        TEXT NOT NULL,
  subject         TEXT NOT NULL,
  html            TEXT NOT NULL,
  body_text       TEXT NOT NULL,
  headers         JSONB,
  dedupe_key      TEXT NOT NULL UNIQUE,
  status          VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
  attempts        SMALLINT NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_at       TIMESTAMPTZ,
  sent_at         TIMESTAMPTZ,
  last_error      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_outbox_due ON email_outbox (next_attempt_at) WHERE status IN ('pending', 'sending');
CREATE INDEX IF NOT EXISTS idx_email_outbox_created ON email_outbox (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_outbox_user ON email_outbox (user_id);

ALTER TABLE email_outbox ENABLE ROW LEVEL SECURITY;

-- Lấy mail đến hạn: đang chờ, hoặc kẹt ở "sending" quá 10 phút (worker chết giữa chừng). SKIP LOCKED: hai server
-- gọi cùng lúc thì mỗi dòng chỉ một server lấy được
CREATE OR REPLACE FUNCTION claim_email_outbox(p_limit INT)
RETURNS SETOF email_outbox
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE email_outbox AS o
  SET status = 'sending', attempts = o.attempts + 1, locked_at = now()
  WHERE o.id IN (
    SELECT id FROM email_outbox
    WHERE (status = 'pending' AND next_attempt_at <= now())
       OR (status = 'sending' AND locked_at < now() - INTERVAL '10 minutes')
    ORDER BY next_attempt_at
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  RETURNING o.*;
$$;

REVOKE ALL ON FUNCTION claim_email_outbox(INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION claim_email_outbox(INT) TO service_role;

COMMIT;
