import { Router } from 'express';

import recommendController from '~/controllers/recommend/recommend.controller.js';
import { auth } from '~/middlewares/auth.js';
import { recommendLimiter } from '~/middlewares/rateLimiter.js';
import validate from '~/middlewares/validate.js';
import { recommendSchema } from '~/validations/recommend/recommend.validation.js';

const router = Router();

// auth trước recommendLimiter: bộ đếm theo req.user.id
router.post('/', auth, recommendLimiter, validate(recommendSchema), (req, res, next) =>
  recommendController.recommend(req, res, next)
);

export default router;
