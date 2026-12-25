import { Router } from 'express';

import authController from '~/controllers/auth.controller.js';
import { requireAdmin } from '~/middlewares/auth.js';
import { loginLimiter } from '~/middlewares/rateLimiter.js';
import validate from '~/middlewares/validate.js';
import { googleLoginSchema, loginSchema } from '~/validations/auth.validation.js';

const router = Router();

router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/google', loginLimiter, validate(googleLoginSchema), authController.googleLogin);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', requireAdmin, authController.me);

export default router;
