-- ============================================================
-- SCHOLARSGO — 021: khóa đăng nhập tăng dần theo email
-- ============================================================
-- Đăng nhập sai quá ngưỡng thì khóa tạm, mỗi lần khóa gấp đôi thời gian, lần khóa thứ 3 thì block email
-- cho tới khi chủ tài khoản đặt lại mật khẩu qua email. Trạng thái nằm trong DB để pm2 restart không mất.
--   failed_login_count  số lần sai kể từ lần khóa gần nhất (về 0 khi bị khóa hoặc đăng nhập đúng)
--   login_lock_level    số lần đã bị khóa (0 = chưa lần nào); đăng nhập đúng hoặc đặt lại mật khẩu thì về 0
--   login_locked_until  còn khóa tạm tới lúc này (NULL = không khóa)
--   login_blocked_at    thời điểm bị block hẳn (NULL = không bị block)
-- Chạy lại nhiều lần không lỗi.

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_lock_level INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_locked_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_blocked_at TIMESTAMPTZ;

COMMIT;
