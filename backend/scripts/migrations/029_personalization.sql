-- ============================================================
-- SCHOLARSGO — 029: cá nhân hóa danh sách học bổng (CV + lượt xem)
-- ============================================================
-- Chạy lại nhiều lần không lỗi.
--   profiles.cv_fields / cv_skills: lĩnh vực + kỹ năng AI đọc từ CV (POST /profile/cv ghi thẳng, tải CV mới thì ghi đè)
--   scholarship_views: lượt mở trang chi tiết, mỗi người mỗi học bổng mỗi ngày (giờ VN) một dòng.
--   Chỉ dùng 30 ngày gần nhất; job hằng ngày xóa dòng cũ hơn (FOR_YOU_WINDOW_DAYS).

BEGIN;

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cv_fields TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cv_skills TEXT[] NOT NULL DEFAULT '{}';
-- NULL = chưa từng tải CV: FE hiện dòng nhắc tải CV
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cv_updated_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS scholarship_views (
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scholarship_id UUID NOT NULL REFERENCES scholarships(id) ON DELETE CASCADE,
  -- Ngày lịch VN: mở 10 lần trong ngày vẫn là một lượt (khóa chính chặn trùng)
  viewed_on      DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
  PRIMARY KEY (user_id, scholarship_id, viewed_on)
);

-- Đọc lượt xem 30 ngày của một người
CREATE INDEX IF NOT EXISTS idx_scholarship_views_user_day ON scholarship_views(user_id, viewed_on);
-- Job xóa dòng cũ theo ngày
CREATE INDEX IF NOT EXISTS idx_scholarship_views_day ON scholarship_views(viewed_on);

-- Bảng mới: bật RLS, không tạo policy (backend dùng service role; khóa anon không đọc ghi được)
ALTER TABLE scholarship_views ENABLE ROW LEVEL SECURITY;

COMMIT;
