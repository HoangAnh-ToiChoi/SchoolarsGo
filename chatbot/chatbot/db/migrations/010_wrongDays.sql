-- Số ngày trong câu trả lời không có ở nguồn được trích (llm/day_check.py). null: dòng ghi trước migration này.
ALTER TABLE turn_metrics ADD COLUMN IF NOT EXISTS wrong_days integer;
