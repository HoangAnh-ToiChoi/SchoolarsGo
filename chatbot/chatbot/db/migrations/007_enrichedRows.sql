-- Bản dữ liệu đã làm giàu: đoạn "Thông tin chính" dựng sẵn (đủ mọi hạn, mức kèm phạm vi) và link thẻ nguồn
-- của học bổng chưa có trang trong app. Bản đồng bộ từ Express để trống hai cột này.
ALTER TABLE scholarships ADD COLUMN IF NOT EXISTS key_info text;
ALTER TABLE scholarships ADD COLUMN IF NOT EXISTS public_url text;
