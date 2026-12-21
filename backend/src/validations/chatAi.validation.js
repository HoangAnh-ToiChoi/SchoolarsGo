import { z } from 'zod';

import { CHAT_AI_MESSAGE_MAX } from '~/constants/chat.js';

// FE gửi null khi chưa có hội thoại / không gắn học bổng
const chatAiMessageSchema = z.object({
  conversationId: z.string().uuid('conversationId không hợp lệ').nullish(),
  scholarshipId: z.string().uuid('scholarshipId không hợp lệ').nullish(),
  message: z
    .string()
    .trim()
    .min(1, 'Nội dung tin nhắn không được rỗng')
    .max(CHAT_AI_MESSAGE_MAX, `Tin nhắn không được vượt quá ${CHAT_AI_MESSAGE_MAX} ký tự`),
  // FE tạo một lần cho mỗi câu hỏi, giữ nguyên khi bấm "Thử lại": câu hỏi không bị lưu hai lần
  clientMessageId: z.string().uuid('clientMessageId không hợp lệ').nullish(),
});

const conversationParamsSchema = z.object({
  id: z.string().uuid('id hội thoại không hợp lệ'),
});

// chat: true = đồng ý, false = rút lại đồng ý; ô chia sẻ câu hỏi là lựa chọn riêng, không tích sẵn
const chatAiConsentSchema = z.object({
  chat: z.boolean(),
  shareQuestions: z.boolean(),
});

export { chatAiMessageSchema, conversationParamsSchema, chatAiConsentSchema };
