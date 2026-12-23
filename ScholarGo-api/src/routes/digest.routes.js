import { Router } from 'express';

import digestController from '~/controllers/digest.controller.js';
import { unsubscribeLimiter } from '~/middlewares/rateLimiter.js';

const router = Router();

// Link hủy trong email tóm tắt: công khai, token ký HMAC tự chứng minh người nhận (utils/unsubscribeToken.js).
// Không qua validate(): token hỏng thì trả trang "link không hợp lệ" thay vì JSON lỗi
router.get('/unsubscribe', unsubscribeLimiter, digestController.unsubscribePage);
router.post('/unsubscribe', unsubscribeLimiter, digestController.unsubscribe);

export default router;
