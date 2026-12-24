-- Kết quả các lượt đo trong eval/results, để Grafana so chat theo luật với chatbot RAG và xem độ trễ, token,
-- chi phí từng bước. Nạp lại toàn bộ bằng `python eval/loadResults.py` (xóa hết rồi ghi, không cộng dồn).
-- Chỉ có mã câu và con số: không có chữ của câu hỏi, câu trả lời hay ghi chú của người chấm.
CREATE TABLE IF NOT EXISTS eval_runs (
  -- Tên thư mục lượt đo trong eval/results, vd. testV2Final
  run text PRIMARY KEY,
  -- rag = chatbot, rule = chat theo luật
  system text NOT NULL,
  split text NOT NULL,
  -- null: lượt đo trước khi tách bản dữ liệu v1 / v2
  data_version text,
  -- Cấu hình rerank của lượt (config.variant): none | bge | bge8
  rerank text NOT NULL,
  commit_hash text NOT NULL,
  model text NOT NULL,
  judge_model text,
  corpus_chunks integer,
  questions integer NOT NULL,
  -- Ngày của bảng giá dùng tính chi phí (telemetry/pricing.py); null khi lượt không có số token
  price_date date,
  loaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eval_turns (
  run text NOT NULL REFERENCES eval_runs (run) ON DELETE CASCADE,
  question_id text NOT NULL,
  kind text,
  intent text,
  -- Bước hiểu câu hỏi hỏng, phải phân loại bằng từ khóa
  understand_fallback boolean NOT NULL DEFAULT false,
  -- Câu mẫu (chào hỏi, ngoài phạm vi): không gọi model viết câu trả lời
  canned boolean,
  -- Câu trả lời do code dựng, không gọi model viết: câu danh sách của chatbot, câu lọc của chat theo luật
  code_written boolean,
  error text,
  rate_limited integer NOT NULL DEFAULT 0,
  understand_ms double precision,
  -- sql_ms, rag_ms lấy từ retrieve.jsonl, file này không đưa lên GitHub: null khi nạp ở máy không có file
  sql_ms double precision,
  rag_ms double precision,
  rerank_ms double precision,
  first_token_ms double precision,
  generate_ms double precision,
  -- Token của bước hiểu câu hỏi + viết câu trả lời (không gồm giám khảo), cùng nghĩa với turn_metrics
  tokens_in integer,
  tokens_out integer,
  -- null khi lượt không gọi model (chat theo luật) hoặc model không có trong bảng giá
  cost_usd numeric(12, 8),
  -- Điểm của giám khảo AI: 1 đúng, 0.5 đúng một phần, 0 sai
  correctness double precision,
  faithfulness double precision,
  refused boolean,
  expect_refusal boolean,
  -- Điểm chủ dự án chấm mù (eval/humanScore.py); null với câu không đưa ra chấm
  human_right boolean,
  human_style smallint,
  PRIMARY KEY (run, question_id)
);

-- Bảng tạo từ bản đầu của file này chưa có cột code_written
ALTER TABLE eval_turns ADD COLUMN IF NOT EXISTS code_written boolean;

-- Số tổng hợp chép nguyên từ summary.json của lượt đo, để bảng Grafana khớp từng số với report.md.
-- scope = all, một loại câu (oneFact…), một nhánh (sql, rag, canned) hoặc một bước (understand, generate, judge).
CREATE TABLE IF NOT EXISTS eval_scores (
  run text NOT NULL REFERENCES eval_runs (run) ON DELETE CASCADE,
  metric text NOT NULL,
  scope text NOT NULL,
  value double precision,
  n integer,
  PRIMARY KEY (run, metric, scope)
);

-- Ngưỡng nghiệm thu của lượt test đã khóa: máy đo (check-<lượt>.json) và chủ dự án chấm (human-<lượt>.json)
CREATE TABLE IF NOT EXISTS eval_gates (
  run text NOT NULL REFERENCES eval_runs (run) ON DELETE CASCADE,
  position smallint NOT NULL,
  gate text NOT NULL,
  label text NOT NULL,
  value double precision,
  -- percent (0–1) | count | score: cách hiện cột value và baseline_value
  unit text NOT NULL,
  sample text,
  threshold text NOT NULL,
  passed boolean NOT NULL,
  -- Số của chat theo luật trên cùng thước đo; null khi thước đo không áp cho bản đó
  baseline_value double precision,
  baseline_sample text,
  PRIMARY KEY (run, gate)
);

GRANT SELECT ON eval_runs TO grafana_reader;
GRANT SELECT ON eval_turns TO grafana_reader;
GRANT SELECT ON eval_scores TO grafana_reader;
GRANT SELECT ON eval_gates TO grafana_reader;
