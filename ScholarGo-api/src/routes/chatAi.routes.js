import { Router } from 'express';

import chatAiController from '~/controllers/chat/chatAi.controller.js';
import { CHAT_AI_RATE_LIMIT } from '~/constants/chat.js';
import { auth } from '~/middlewares/auth.js';
import { createLimiter } from '~/middlewares/rateLimiter.js';
import validate from '~/middlewares/validate.js';
import { chatAiConsentSchema, chatAiMessageSchema, conversationParamsSchema } from '~/validations/chat/chatAi.validation.js';

// Mỗi tin có thể chiếm hàng đợi một câu của laptop: đếm theo người dùng (chạy sau auth)
const messageLimiter = createLimiter(CHAT_AI_RATE_LIMIT.max, CHAT_AI_RATE_LIMIT.windowSeconds, CHAT_AI_RATE_LIMIT.message, {
  keyGenerator: req => req.user.id,
});

const router = Router();

router.use(auth);

router.get('/status', chatAiController.getStatus);
router.post('/messages', messageLimiter, validate(chatAiMessageSchema), chatAiController.sendMessage);
router.get('/conversations', chatAiController.listConversations);
router.get('/conversations/:id', validate(conversationParamsSchema, 'params'), chatAiController.getConversation);
router.delete('/conversations/:id', validate(conversationParamsSchema, 'params'), chatAiController.deleteConversation);
router.put('/consent', validate(chatAiConsentSchema), chatAiController.setConsent);

export default router;
