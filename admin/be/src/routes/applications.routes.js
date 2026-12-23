import { Router } from 'express';

import applicationController from '~/controllers/application.controller.js';
import validate from '~/middlewares/validate.js';
import { applicationListSchema } from '~/validations/list.validation.js';

const router = Router();

router.get('/', validate(applicationListSchema, 'query'), applicationController.list);

export default router;
