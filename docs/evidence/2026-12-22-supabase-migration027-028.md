# 2026-12-22 · Supabase production · Migration 027 + 028 (chatbot /chatAi)

| Mục | Giá trị |
|---|---|
| Thời gian | 22/12/2026 00:27 giờ VN (17:27 UTC) · vài giây |
| Script | `backend/scripts/migrate.js` (nhánh `feat/chatAiExpress`, HEAD `026c0d5`) · `--env=<.env.cloud> --allow-remote` |
| Duyệt | Người dùng yêu cầu rõ 22/12 00:25 ("Chạy migration 027 và 028 trên Supabase production") |
| Kiểm trước | `--dry-run`: chỉ 027, 028 đang chờ (không còn migration nào khác). Cả hai chỉ thêm (CREATE TABLE / INDEX IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, ENABLE RLS), mỗi file trong BEGIN … COMMIT |

## Kết quả kiểm lại (chỉ đọc)

- `schema_migrations`: 027 áp lúc 17:27:14.743Z, 028 lúc 17:27:14.946Z (UTC).
- Bảng `chat_conversations`, `chat_ai_messages`: RLS bật, 0 policy (backend dùng service role, giống 011).
- `profiles` có thêm `chat_consent_at`, `chat_consent_version`, `chat_share_questions`.
- `chat_ai_messages` có `client_message_id`; index `uq_chat_ai_messages_conversation_client`, `idx_chat_ai_messages_user_client`, `idx_chat_ai_messages_conversation_created`, `idx_chat_conversations_user_updated`, `idx_scholarships_updated_id`.
- Bảng cũ `chat_messages` (012) giữ nguyên; backend đang chạy production không đổi hành vi.

Chưa deploy backend `feat/chatAiExpress`. Không ghi host DB, mật khẩu.
