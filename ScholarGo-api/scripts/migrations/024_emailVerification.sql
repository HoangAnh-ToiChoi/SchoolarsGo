-- ============================================================
-- SCHOLARSGO — 024: xác minh email khi đăng ký (docs/emailVerification/plan.md)
-- ============================================================
--   email_verified_at     thời điểm bấm link xác minh (NULL = chưa xác minh: không đăng nhập / không dùng được)
--   verify_token          sha256 (hex) của token trong link, giống reset_token ở 002; chỉ dùng một lần
--   verify_token_expires  link sống 24 giờ (VERIFY_TOKEN_TTL_MS)
-- Tài khoản đang có: BẮT XÁC MINH LẠI (sếp chốt 2026-12-04), trừ admin (coi như đã xác minh).
-- Code cũng miễn admin theo role (utils/emailVerification.js), nên admin tạo sau qua seedAdmin không bị chặn.
-- Chạy lại nhiều lần không lỗi.

BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verified_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verify_token         VARCHAR(64),
  ADD COLUMN IF NOT EXISTS verify_token_expires TIMESTAMPTZ;

-- Tra token khi bấm link; phần lớn dòng không có token nên index một phần
CREATE INDEX IF NOT EXISTS idx_users_verify_token ON users (verify_token) WHERE verify_token IS NOT NULL;

UPDATE users SET email_verified_at = now() WHERE role = 'admin' AND email_verified_at IS NULL;

COMMIT;
