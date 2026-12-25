import { Router } from 'express';

import authController from '~/controllers/auth/auth.controller.js';
import {
  registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema, verifyEmailSchema, resendVerificationSchema, googleLoginSchema,
} from '~/validations/auth/auth.validation.js';
import validate from '~/middlewares/validate.js';
import { auth } from '~/middlewares/auth.js';
import {
  loginIpLimiter,
  registerLimiter,
  forgotPasswordIpLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  refreshLimiter,
  changePasswordLimiter,
  verifyEmailLimiter,
  resendVerificationLimiter,
} from '~/middlewares/rateLimiter.js';

const router = Router();

router.post('/register', registerLimiter, validate(registerSchema), authController.register);
router.post('/login', loginIpLimiter, validate(loginSchema), authController.login);
router.post('/google', loginIpLimiter, validate(googleLoginSchema), authController.googleLogin);
router.post('/refresh', refreshLimiter, authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', auth, authController.me);
router.get('/account', auth, authController.account);
router.get('/sessions', auth, authController.sessions);
router.delete('/sessions/:id', auth, authController.endSession);
router.patch('/password', auth, changePasswordLimiter, validate(changePasswordSchema), authController.changePassword);
router.post('/forgotPassword', forgotPasswordIpLimiter, forgotPasswordLimiter, validate(forgotPasswordSchema), authController.forgotPassword);
router.post('/verifyEmail', verifyEmailLimiter, validate(verifyEmailSchema), authController.verifyEmail);
router.post('/resendVerification', resendVerificationLimiter, validate(resendVerificationSchema), authController.resendVerification);
router.post('/resetPassword', resetPasswordLimiter, validate(resetPasswordSchema), authController.resetPassword);

export default router;