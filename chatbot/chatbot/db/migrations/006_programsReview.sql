-- Bổ sung bảng programs (Phần 4): bằng chứng từng giá trị, mã băm trang để biết trang đổi, và quyết định duyệt.
-- evidence = { "tuition": "câu trích", … }: chỉ nằm ở Postgres local, không đưa lên GitHub.
ALTER TABLE programs ADD COLUMN IF NOT EXISTS tuition_period text;
ALTER TABLE programs ADD COLUMN IF NOT EXISTS gpa_scale numeric(5, 2);
ALTER TABLE programs ADD COLUMN IF NOT EXISTS evidence jsonb NOT NULL DEFAULT '{}';
ALTER TABLE programs ADD COLUMN IF NOT EXISTS page_sha256 text;
-- Dòng bị loại vẫn giữ lại để lần nạp sau không đưa nó trở lại
ALTER TABLE programs ADD COLUMN IF NOT EXISTS rejected_at timestamptz;
-- Trang trường có khi ghi GPA theo thang 100: numeric(3, 2) không chứa được
ALTER TABLE programs ALTER COLUMN min_gpa TYPE numeric(5, 2);
