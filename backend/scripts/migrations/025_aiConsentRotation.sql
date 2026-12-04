-- ============================================================
-- SCHOLARSGO — 025: đồng ý gửi hồ sơ sang dịch vụ AI + xoay vòng hồ sơ ở thông báo mức 2
-- ============================================================
--   profiles.ai_consent       người dùng đồng ý gửi hồ sơ (GPA, quốc tịch, năm sinh, bio, kinh nghiệm) sang dịch vụ AI
--                             để chấm gợi ý. Mặc định false: chưa đồng ý thì gợi ý chấm theo luật, không gửi gì ra ngoài
--   profiles.last_matched_at  lần cuối job mức 2 xét hồ sơ này. Job lấy hồ sơ lâu chưa xét trước (NULL trước hết),
--                             nên không ai chiếm được chỗ bằng cách cập nhật hồ sơ liên tục
-- Chạy lại nhiều lần không lỗi.

BEGIN;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS ai_consent      BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_matched_at TIMESTAMPTZ;

-- Job mức 2: hồ sơ đã bật, lâu chưa xét trước
DROP INDEX IF EXISTS idx_profiles_match_alerts;
CREATE INDEX IF NOT EXISTS idx_profiles_match_alerts_rotation
  ON profiles (last_matched_at NULLS FIRST, user_id) WHERE match_alerts;

COMMIT;
