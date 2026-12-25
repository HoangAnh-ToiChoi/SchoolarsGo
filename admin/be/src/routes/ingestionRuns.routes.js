import { Router } from 'express';

import ingestionRunController from '~/controllers/ingestionRun.controller.js';
import validate from '~/middlewares/validate.js';
import { ingestionRunListSchema } from '~/validations/list.validation.js';

const router = Router();

router.get('/', validate(ingestionRunListSchema, 'query'), ingestionRunController.list);

export default router;
