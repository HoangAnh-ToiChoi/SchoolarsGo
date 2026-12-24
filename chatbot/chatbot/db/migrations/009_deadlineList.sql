-- Mọi mốc hạn kèm phạm vi và loại; cột deadline cũ chỉ giữ được một ngày
ALTER TABLE scholarships ADD COLUMN IF NOT EXISTS deadlines jsonb;
ALTER TABLE scholarships ADD COLUMN IF NOT EXISTS deadline_checked_at date;
