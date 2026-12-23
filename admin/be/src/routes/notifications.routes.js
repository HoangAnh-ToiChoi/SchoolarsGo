import { Router } from 'express';

import notificationController from '~/controllers/notification.controller.js';
import validate from '~/middlewares/validate.js';
import { notificationListSchema } from '~/validations/list.validation.js';

const router = Router();

router.get('/', validate(notificationListSchema, 'query'), notificationController.list);

export default router;
