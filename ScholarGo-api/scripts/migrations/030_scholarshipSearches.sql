-- ============================================================
-- SCHOLARSGO — 030: lượt tìm kiếm làm tín hiệu cá nhân hóa (forYou)
-- ============================================================
-- Chạy lại nhiều lần không lỗi.
--   scholarship_searches: từ khóa người dùng đã đăng nhập gõ ở trang Khám phá, chỉ lưu phần nhận ra được
--   (nước / bậc học / mức tài trợ chuẩn, vd. "học bổng Nhật thạc sĩ" → Japan + Master), không lưu chữ gốc.
--   Mỗi người mỗi tổ hợp mỗi ngày (giờ VN) một dòng. Chỉ dùng 30 ngày gần nhất; job hằng ngày xóa dòng cũ hơn.

BEGIN;

CREATE TABLE IF NOT EXISTS scholarship_searches (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Khóa gộp trùng của tổ hợp đã nhận ra, vd. 'Japan|Master|' (cùng tổ hợp trong ngày = một lượt)
  term_key    TEXT NOT NULL,
  countries   TEXT[] NOT NULL DEFAULT '{}',
  degrees     TEXT[] NOT NULL DEFAULT '{}',
  coverages   TEXT[] NOT NULL DEFAULT '{}',
  searched_on DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
  PRIMARY KEY (user_id, term_key, searched_on)
);

-- Đọc lượt tìm 30 ngày của một người
CREATE INDEX IF NOT EXISTS idx_scholarship_searches_user_day ON scholarship_searches(user_id, searched_on);
-- Job xóa dòng cũ theo ngày
CREATE INDEX IF NOT EXISTS idx_scholarship_searches_day ON scholarship_searches(searched_on);

-- Bảng mới: bật RLS, không tạo policy (backend dùng service role; khóa anon không đọc ghi được)
ALTER TABLE scholarship_searches ENABLE ROW LEVEL SECURITY;

COMMIT;
