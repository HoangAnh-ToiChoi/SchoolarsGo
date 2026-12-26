-- ============================================================
-- SCHOLARSGO — 036: nhớ lần dùng web gần nhất sau khi phiên bị xóa (docs/notifications/spec.md mục 5.3)
-- ============================================================
-- Mail mời quay lại lần hai gửi khi vắng 14 ngày, mà phiên đăng nhập (user_sessions) hết hạn sau 7 ngày rồi bị job đêm
-- xóa. Job đó chép last_used_at của phiên sang cột này ngay trong câu xóa (session.model deleteOld).
-- NULL = chưa có phiên nào bị xóa từ lúc chạy migration; còn phiên thì đọc user_sessions.
-- Không cần index: job mời quay lại chạy mỗi ngày một lần và gộp với user_sessions của mọi người.
-- CHẠY TRƯỚC khi deploy code: job dọn phiên và job mời quay lại đọc / ghi cột này. Chạy lại nhiều lần không lỗi.

ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
