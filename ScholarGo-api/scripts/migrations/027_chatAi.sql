-- ============================================================
-- SCHOLARSGO — 027: chatbot RAG (/chatAi)
-- ============================================================
--   chat_conversations    hội thoại của người dùng, có thể gắn một học bổng ("Hỏi về học bổng này")
--   chat_ai_messages      tin nhắn của hội thoại: câu hỏi, câu trả lời đã gộp token, nguồn trích dẫn,
--                         chế độ trả lời (ai = chatbot trên laptop, basic = regex khi laptop tắt),
--                         incomplete = chatbot lỗi giữa chừng, chỉ lưu phần đã sinh
--   profiles.chat_consent_at / chat_consent_version   lúc người dùng đồng ý dùng trợ lý AI + phiên bản nội dung đồng ý.
--                         NULL = chưa đồng ý: /chatAi/messages vẫn trả lời ở chế độ cơ bản, không gửi gì cho chatbot
--   profiles.chat_share_questions   ô đồng ý thứ hai, riêng biệt: cho dùng câu hỏi (đã che PII) làm bộ câu hỏi chuẩn
--   idx_scholarships_updated_id     route nội bộ /internal/scholarships/changes phân trang theo (updated_at, id)
-- Laptop không giữ trạng thái người dùng: lịch sử, đồng ý đều ở đây (docs/plans/ragChatbot.md, cập nhật 21/12/2026).
-- Chạy lại nhiều lần không lỗi.

BEGIN;

CREATE TABLE IF NOT EXISTS chat_conversations (
  id             UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title          VARCHAR(200) NOT NULL,
  -- Học bổng bị xóa thì hội thoại vẫn còn, chỉ mất bộ lọc mặc định
  scholarship_id UUID         REFERENCES scholarships(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Danh sách hội thoại của một người, mới nhất trước
CREATE INDEX IF NOT EXISTS idx_chat_conversations_user_updated
  ON chat_conversations (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_ai_messages (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Xóa hội thoại là xóa cứng cả tin nhắn (thiết kế mục 6)
  conversation_id UUID        NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  -- Lặp user_id để mọi truy vấn tin nhắn lọc thẳng theo người dùng, không phải tin vào conversation_id
  user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role            VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
  content         TEXT        NOT NULL,
  -- [{ n, title, url, updatedAt, kind }] đúng sự kiện SSE `sources`
  sources         JSONB       NOT NULL DEFAULT '[]'::jsonb,
  -- Chỉ tin của trợ lý có chế độ trả lời
  mode            VARCHAR(10) CHECK (mode IN ('ai', 'basic')),
  incomplete      BOOLEAN     NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Đọc tin của một hội thoại theo thứ tự thời gian, và 12 tin gần nhất gửi kèm câu hỏi
CREATE INDEX IF NOT EXISTS idx_chat_ai_messages_conversation_created
  ON chat_ai_messages (conversation_id, created_at);

-- Không tạo policy (xem 011_rlsLockdown.sql): backend dùng service role, khóa anon không đọc ghi được gì
ALTER TABLE chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_ai_messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS chat_consent_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS chat_consent_version VARCHAR(20),
  ADD COLUMN IF NOT EXISTS chat_share_questions BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_scholarships_updated_id ON scholarships (updated_at, id);

COMMIT;
