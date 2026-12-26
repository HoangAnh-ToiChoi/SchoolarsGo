-- Kết quả và chi phí mỗi lượt, câu hỏi trượt, nhật ký cập nhật chỉ mục.
-- outcome: answered / noAnswer / noDocs / outOfScope / limited / error / aborted (telemetry/outcome.py).
-- cost_usd = null khi model không có trong bảng giá (vd. Ollama trên máy), không phải 0 đồng.
ALTER TABLE turn_metrics ADD COLUMN IF NOT EXISTS outcome text;
ALTER TABLE turn_metrics ADD COLUMN IF NOT EXISTS cost_usd numeric(12, 8);

-- Chỉ có câu của người đã đồng ý chia sẻ, đã che PII. Vẫn cố ý không có user_id hay conversation_hash
ALTER TABLE question_samples ADD COLUMN IF NOT EXISTS outcome text;
ALTER TABLE question_samples ADD COLUMN IF NOT EXISTS intent text;
CREATE INDEX IF NOT EXISTS idx_question_samples_created_at ON question_samples (created_at);

CREATE TABLE IF NOT EXISTS index_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  started_at timestamptz NOT NULL,
  finished_at timestamptz NOT NULL DEFAULT now(),
  full_pull boolean NOT NULL DEFAULT false,
  changed integer NOT NULL DEFAULT 0,
  removed integer NOT NULL DEFAULT 0,
  chunks integer NOT NULL DEFAULT 0,
  encoded integer NOT NULL DEFAULT 0,
  -- Tên lớp lỗi; null = xong bình thường
  error_code text
);
GRANT SELECT ON index_runs TO grafana_reader;
