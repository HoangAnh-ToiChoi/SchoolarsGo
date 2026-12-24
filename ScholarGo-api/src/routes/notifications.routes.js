/** NotificationRoutes — chuông thông báo trên header + cài đặt kênh thông báo */
import { Router } from 'express';

import notificationController from '~/controllers/notification.controller.js';
import { auth } from '~/middlewares/auth.js';
import validate from '~/middlewares/validate.js';
import {
  notificationQuerySchema, notificationIdSchema, notificationPreferenceSchema,
} from '~/validations/notification.validation.js';

const router = Router();

router.get('/', auth, validate(notificationQuerySchema, 'query'), notificationController.getAll);

// Đặt trước /:id để "readAll", "preferences" không bị hiểu là id
router.patch('/readAll', auth, notificationController.markAllRead);

router.get('/preferences', auth, notificationController.getPreferences);

router.put('/preferences', auth, validate(notificationPreferenceSchema), notificationController.updatePreferences);

router.patch('/:id/read', auth, validate(notificationIdSchema, 'params'), notificationController.markRead);

router.post('/:id/open', auth, validate(notificationIdSchema, 'params'), notificationController.open);

router.post('/:id/dismiss', auth, validate(notificationIdSchema, 'params'), notificationController.dismiss);

export default router;
