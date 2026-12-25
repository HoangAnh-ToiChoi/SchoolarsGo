import { Router } from 'express';

import sessionAdminController from '~/controllers/sessionAdmin.controller.js';
import validate from '~/middlewares/validate.js';
import { idParamsSchema, sessionListSchema } from '~/validations/list.validation.js';

const router = Router();

router.get('/', validate(sessionListSchema, 'query'), sessionAdminController.list);
router.delete('/:id', validate(idParamsSchema, 'params'), sessionAdminController.revoke);

export default router;
