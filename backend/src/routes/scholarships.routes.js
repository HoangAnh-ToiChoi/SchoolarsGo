import { Router } from 'express';

import scholarshipController from '~/controllers/scholarship.controller.js';
import { auth, optionalAuth } from '~/middlewares/auth.js';
import validate from '~/middlewares/validate.js';
import { scholarshipQuerySchema, scholarshipIdParamsSchema } from '~/validations/scholarship.validation.js';

const router = Router();

router.get(
  '/',
  optionalAuth,
  validate(scholarshipQuerySchema, 'query'),
  scholarshipController.getAll
);

router.get('/featured', scholarshipController.getFeatured);

router.get('/countries', scholarshipController.getCountries);

// :id là UUID hoặc slug
router.get('/:id', optionalAuth, scholarshipController.getById);

// Xét hồ sơ của người đang đăng nhập với điều kiện học bổng: bậc học, GPA, IELTS, quốc tịch, tuổi
router.get('/:id/eligibility', auth, validate(scholarshipIdParamsSchema, 'params'), scholarshipController.getEligibility);

export default router;