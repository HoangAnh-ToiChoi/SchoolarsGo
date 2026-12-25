-- ============================================================
-- SCHOLARSGO — 017: theo dõi bộ lọc (thông báo mức 1)
-- ============================================================
-- Chạy lại nhiều lần không lỗi.

BEGIN;

CREATE TABLE IF NOT EXISTS scholarship_alerts (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  filters    JSONB       NOT NULL,
  enabled    BOOLEAN     NOT NULL DEFAULT true,
  -- Chỉ báo học bổng thêm sau mốc này: tắt rồi bật lại không báo bù
  enabled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- jsonb so sánh không phụ thuộc thứ tự khóa. Index này cũng phục vụ lọc theo user_id
  CONSTRAINT scholarship_alerts_once_per_filter UNIQUE (user_id, filters)
);

-- Tối đa 5 theo dõi mỗi người (ALERT_MAX_PER_USER). Service đếm trước để báo lỗi rõ; trigger chặn nhiều request
-- gửi cùng lúc: khóa theo người dùng rồi mới đếm, quá 5 thì bỏ dòng (INSERT trả về rỗng).
CREATE OR REPLACE FUNCTION limit_scholarship_alerts() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  total INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('scholarship_alerts:' || NEW.user_id::text, 0));
  SELECT count(*) INTO total FROM scholarship_alerts WHERE user_id = NEW.user_id;
  IF total >= 5 THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_limit_scholarship_alerts ON scholarship_alerts;
CREATE TRIGGER trg_limit_scholarship_alerts
  BEFORE INSERT ON scholarship_alerts
  FOR EACH ROW EXECUTE FUNCTION limit_scholarship_alerts();

-- Job lấy các theo dõi đang bật
CREATE INDEX IF NOT EXISTS idx_scholarship_alerts_enabled ON scholarship_alerts (created_at, id) WHERE enabled;

-- Không tạo policy (xem 011_rlsLockdown.sql): backend dùng service role, khóa anon không đọc ghi được gì
ALTER TABLE scholarship_alerts ENABLE ROW LEVEL SECURITY;

-- NULL = chưa xét với các theo dõi. Thêm cột kèm DEFAULT rồi bỏ DEFAULT: học bổng có sẵn coi như đã xét
-- (không báo dồn ngày đầu), học bổng thêm sau mang NULL. Chạy lại không đụng dòng đang chờ xét.
ALTER TABLE scholarships ADD COLUMN IF NOT EXISTS alerts_checked_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE scholarships ALTER COLUMN alerts_checked_at DROP DEFAULT;

CREATE INDEX IF NOT EXISTS idx_scholarships_alerts_unchecked
  ON scholarships (relevance_score DESC, deadline)
  WHERE alerts_checked_at IS NULL AND is_active;

-- Theo dõi đã tạo ra thông báo; xóa theo dõi thì giữ thông báo, chỉ mất tên
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS alert_id UUID REFERENCES scholarship_alerts(id) ON DELETE SET NULL;
-- Bộ lọc lúc báo: đếm lượt trong tuần theo người + bộ lọc, xóa rồi tạo lại theo dõi không đặt lại lượt
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS alert_filters JSONB;
CREATE INDEX IF NOT EXISTS idx_notifications_alert ON notifications (alert_id) WHERE alert_id IS NOT NULL;

-- Chuông lấy riêng từng loại; job đếm học bổng mới đã báo trong tuần
CREATE INDEX IF NOT EXISTS idx_notifications_user_type_created ON notifications (user_id, type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_new_match_created ON notifications (created_at) WHERE type = 'new_match';

CREATE INDEX IF NOT EXISTS idx_notifications_new_match_scholarship ON notifications (scholarship_id) WHERE type = 'new_match';

-- PostgREST nạp lại quan hệ notifications → scholarship_alerts
NOTIFY pgrst, 'reload schema';

COMMIT;
