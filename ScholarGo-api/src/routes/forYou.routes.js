import { Router } from 'express';

import forYouController from '~/controllers/forYou/forYou.controller.js';
import { auth } from '~/middlewares/auth.js';
import validate from '~/middlewares/validate.js';
import { forYouQuerySchema } from '~/validations/forYou/forYou.validation.js';

const router = Router();

router.get('/', auth, validate(forYouQuerySchema, 'query'), (req, res) => forYouController.list(req, res));

export default router;
