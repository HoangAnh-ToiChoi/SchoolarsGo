/** NotificationRoutes — chuông thông báo trên header + cài đặt kênh thông báo */
import { Router } from 'express';

import notificationController from '~/controllers/notification/notification.controller.js';
import unsubscribeController from '~/controllers/notification/unsubscribe.controller.js';
import { auth } from '~/middlewares/auth.js';
import { unsubscribeLimiter } from '~/middlewares/rateLimiter.js';
import validate from '~/middlewares/validate.js';
import {
  notificationQuerySchema, notificationIdSchema, notificationPreferenceSchema,
} from '~/validations/notification/notification.validation.js';

const router = Router();

router.get('/', auth, validate(notificationQuerySchema, 'query'), notificationController.getAll);

// Đặt trước /:id để "readAll", "preferences" không bị hiểu là id
router.patch('/readAll', auth, notificationController.markAllRead);

router.get('/preferences', auth, notificationController.getPreferences);

router.put('/preferences', auth, validate(notificationPreferenceSchema), notificationController.updatePreferences);

// Link hủy trong mail gợi ý: công khai, token ký HMAC tự chứng minh người nhận (utils/notification/unsubscribeToken.js).
// Không qua validate(): token hỏng thì trả trang "link không hợp lệ" thay vì JSON lỗi
router.get('/unsubscribe', unsubscribeLimiter, unsubscribeController.showPage);
router.post('/unsubscribe', unsubscribeLimiter, unsubscribeController.unsubscribe);

router.patch('/:id/read', auth, validate(notificationIdSchema, 'params'), notificationController.markRead);

router.post('/:id/open', auth, validate(notificationIdSchema, 'params'), notificationController.open);

router.post('/:id/dismiss', auth, validate(notificationIdSchema, 'params'), notificationController.dismiss);

export default router;
