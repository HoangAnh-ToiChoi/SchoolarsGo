-- ============================================================
-- SCHOLARSGO — 028: khóa idempotent cho câu hỏi /chatAi
-- ============================================================
--   chat_ai_messages.client_message_id   uuid do FE tạo cho mỗi câu hỏi, giữ nguyên khi bấm "Thử lại".
--                         Đã có tin user cùng khóa thì backend dùng lại dòng đó, không lưu câu hỏi lần hai.
--                         NULL = FE cũ không gửi khóa (tin trợ lý cũng luôn NULL).
--   uq_chat_ai_messages_conversation_client   một khóa chỉ một tin trong một hội thoại
--   idx_chat_ai_messages_user_client          tìm lại câu hỏi khi lần gửi đầu lỗi trước lúc FE nhận conversationId
-- Phải chạy TRƯỚC khi deploy backend có clientMessageId. Chạy lại nhiều lần không lỗi.

BEGIN;

ALTER TABLE chat_ai_messages
  ADD COLUMN IF NOT EXISTS client_message_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_ai_messages_conversation_client
  ON chat_ai_messages (conversation_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_ai_messages_user_client
  ON chat_ai_messages (user_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

COMMIT;
