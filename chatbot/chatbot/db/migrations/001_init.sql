-- Postgres local trên laptop. Chạy lại nhiều lần không lỗi: chỉ CREATE ... IF NOT EXISTS, không DROP.
-- Lịch sử hội thoại và đồng ý nằm ở Supabase (cập nhật 21/12/2026), không có bảng ở đây.

-- Bản chép các cột công khai của scholarships (Supabase), dùng cho tra SQL và trích dẫn
CREATE TABLE IF NOT EXISTS scholarships (
  id uuid PRIMARY KEY,
  slug text,
  title text NOT NULL,
  provider text,
  country text,
  university text,
  degree text,
  field_of_study text,
  amount numeric(12, 2),
  currency text,
  coverage text,
  -- Hạn = ngày lịch giờ VN (YYYY-MM-DD 00:00:00), giữ đúng cách lưu của Supabase
  deadline timestamp,
  intake text,
  language text,
  min_gpa numeric(3, 2),
  min_ielts numeric(2, 1),
  summary text,
  eligibility text,
  requirements text,
  benefits text,
  application_url text,
  source_url text,
  is_active boolean NOT NULL DEFAULT true,
  admin_locked_at timestamptz,
  updated_at timestamptz NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_scholarships_country ON scholarships (country);
CREATE INDEX IF NOT EXISTS idx_scholarships_degree ON scholarships (degree);
CREATE INDEX IF NOT EXISTS idx_scholarships_deadline ON scholarships (deadline);
CREATE INDEX IF NOT EXISTS idx_scholarships_updated_at ON scholarships (updated_at);

-- Chương trình học trích từ trang trường (Phần 4). needs_review = true: thẻ nguồn gắn "chưa kiểm chứng"
CREATE TABLE IF NOT EXISTS programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scholarship_id uuid NOT NULL REFERENCES scholarships (id) ON DELETE CASCADE,
  university text,
  program_name text NOT NULL,
  degree text,
  tuition numeric(12, 2),
  currency text,
  intake text,
  min_ielts numeric(2, 1),
  min_gpa numeric(3, 2),
  deadline timestamp,
  requirements text,
  source_url text NOT NULL,
  crawled_at timestamptz NOT NULL,
  extract_model text NOT NULL,
  needs_review boolean NOT NULL DEFAULT true,
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_programs_scholarship_id ON programs (scholarship_id);

-- Câu hỏi người thử đã che PII, dùng làm bộ câu hỏi chuẩn. Cố ý không có user_id
CREATE TABLE IF NOT EXISTS question_samples (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  text_masked text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Mốc đồng bộ (ví dụ key = 'scholarships.updatedAt')
CREATE TABLE IF NOT EXISTS sync_state (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
