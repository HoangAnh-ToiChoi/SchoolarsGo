-- Lỗi và 429 mỗi lượt cho dashboard Grafana. Dòng ghi trước migration này: error_code = null, rate_limited = 0.
-- error_code = tên lớp lỗi (vd. ReadError), không chứa nội dung câu hỏi / câu trả lời.
ALTER TABLE turn_metrics ADD COLUMN IF NOT EXISTS error_code text;
ALTER TABLE turn_metrics ADD COLUMN IF NOT EXISTS rate_limited integer NOT NULL DEFAULT 0;
