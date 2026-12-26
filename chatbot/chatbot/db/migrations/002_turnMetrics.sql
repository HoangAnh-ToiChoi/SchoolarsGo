-- Số đo mỗi lượt chat live (Grafana đọc trực tiếp). Không có user_id, không có nội dung câu hỏi.
CREATE TABLE IF NOT EXISTS turn_metrics (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- sha256 của conversationId: đếm lượt theo hội thoại mà không nối ngược được về Supabase
  conversation_hash text,
  variant text NOT NULL,
  intent text,
  -- {"understand": ms, "sql": ms, "rag": ms, "rerank": ms, "generate": ms, "firstToken": ms, "total": ms}
  latency_ms jsonb NOT NULL DEFAULT '{}'::jsonb,
  tokens_in integer NOT NULL DEFAULT 0,
  tokens_out integer NOT NULL DEFAULT 0,
  tool_calls integer NOT NULL DEFAULT 0,
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_turn_metrics_created_at ON turn_metrics (created_at);
