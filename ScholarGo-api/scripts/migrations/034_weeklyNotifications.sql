-- ============================================================
-- SCHOLARSGO — 034: thông báo theo lịch tuần, bỏ mail tóm tắt thứ Hai (docs/notifications/spec.md)
-- ============================================================
--   notification_preferences   bỏ kênh 'digest', còn instant (chuông + mail) · bell (chỉ chuông) · off.
--                              Ai đang 'digest' vẫn muốn nhận mail nên chuyển thành 'instant'; 'bell' / 'off' giữ nguyên
--   notifications              digest_sent_at đổi thành mailed_at: thông báo này đã vào mail chưa. Nhắc hạn ghi lúc
--                              lưu học bổng / mở chuông chưa có mail, job 2:00 dựa vào cột này để gửi bù
--   email_outbox.kind          theo luồng: deadline (nhắc hạn) · new_match (học bổng mới Chủ nhật) · comeback (mời quay lại)
-- Chạy lại nhiều lần không lỗi.

BEGIN;

-- ---------- notification_preferences ----------
UPDATE notification_preferences
SET deadline = CASE WHEN deadline = 'digest' THEN 'instant' ELSE deadline END,
    filter   = CASE WHEN filter   = 'digest' THEN 'instant' ELSE filter   END,
    profile  = CASE WHEN profile  = 'digest' THEN 'instant' ELSE profile  END,
    interest = CASE WHEN interest = 'digest' THEN 'instant' ELSE interest END
WHERE 'digest' IN (deadline, filter, profile, interest);

ALTER TABLE notification_preferences
  ALTER COLUMN filter   SET DEFAULT 'instant',
  ALTER COLUMN interest SET DEFAULT 'instant';

ALTER TABLE notification_preferences DROP CONSTRAINT IF EXISTS notification_preferences_channels;
ALTER TABLE notification_preferences ADD CONSTRAINT notification_preferences_channels CHECK (
  deadline IN ('instant', 'bell', 'off') AND filter IN ('instant', 'bell', 'off')
  AND profile IN ('instant', 'bell', 'off') AND interest IN ('instant', 'bell', 'off')
);

-- ---------- notifications ----------
DROP INDEX IF EXISTS idx_notifications_digest_pending;

-- Lần chạy đầu (chỉ có cột cũ): đổi tên và coi mọi thông báo cũ là đã gửi mail, để job không gửi dồn thông báo từ trước.
-- Chạy lại cả bộ migration thì 023 thêm lại digest_sent_at (rỗng) trong khi mailed_at đã có: chỉ cần bỏ cột thừa
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'notifications' AND column_name = 'mailed_at') THEN
    ALTER TABLE notifications DROP COLUMN IF EXISTS digest_sent_at;
  ELSIF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'notifications' AND column_name = 'digest_sent_at') THEN
    ALTER TABLE notifications RENAME COLUMN digest_sent_at TO mailed_at;
    UPDATE notifications SET mailed_at = created_at WHERE mailed_at IS NULL;
  END IF;
END $$;

-- Job 2:00 tìm nhắc hạn chưa vào mail theo ngày hạn
CREATE INDEX IF NOT EXISTS idx_notifications_deadline_unmailed
  ON notifications (deadline_day) WHERE type = 'deadline' AND mailed_at IS NULL;

-- ---------- email_outbox ----------
ALTER TABLE email_outbox DROP CONSTRAINT IF EXISTS email_outbox_kind_check;

UPDATE email_outbox
SET kind = CASE WHEN subject LIKE 'Sắp hết hạn:%' OR subject LIKE '% học bổng sắp hết hạn' THEN 'deadline' ELSE 'new_match' END
WHERE kind IN ('instant', 'digest');

ALTER TABLE email_outbox ADD CONSTRAINT email_outbox_kind_check CHECK (kind IN ('deadline', 'new_match', 'comeback'));

COMMIT;
