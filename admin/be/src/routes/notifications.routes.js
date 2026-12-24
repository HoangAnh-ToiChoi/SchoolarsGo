import { Router } from 'express';

import notificationController from '~/controllers/notification.controller.js';
import validate from '~/middlewares/validate.js';
import { notificationListSchema, outboxListSchema } from '~/validations/list.validation.js';

const router = Router();

router.get('/', validate(notificationListSchema, 'query'), notificationController.list);
router.get('/outbox', validate(outboxListSchema, 'query'), notificationController.listOutbox);
router.get('/stats', notificationController.getStats);

export default router;
