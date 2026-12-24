/** Đường dẫn cũ: mail tóm tắt thứ Hai đã gửi trước 12/2026 có link hủy trỏ vào /api/digest/unsubscribe, link đó phải còn dùng được */
import { Router } from 'express';

import unsubscribeController from '~/controllers/notification/unsubscribe.controller.js';
import { unsubscribeLimiter } from '~/middlewares/rateLimiter.js';

const router = Router();

router.get('/unsubscribe', unsubscribeLimiter, unsubscribeController.showPage);
router.post('/unsubscribe', unsubscribeLimiter, unsubscribeController.unsubscribe);

export default router;
