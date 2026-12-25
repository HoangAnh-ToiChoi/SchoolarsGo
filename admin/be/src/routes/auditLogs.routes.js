import { Router } from 'express';

import auditLogController from '~/controllers/auditLog.controller.js';
import validate from '~/middlewares/validate.js';
import { auditLogListSchema } from '~/validations/list.validation.js';

const router = Router();

router.get('/', validate(auditLogListSchema, 'query'), auditLogController.list);

export default router;
