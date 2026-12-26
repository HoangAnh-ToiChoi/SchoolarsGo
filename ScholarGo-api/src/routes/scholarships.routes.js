import { Router } from 'express';

import scholarshipController from '~/controllers/scholarship/scholarship.controller.js';
import { auth, authIfPersonalized, optionalAuth } from '~/middlewares/auth.js';
import validate from '~/middlewares/validate.js';
import { similarLimiter } from '~/middlewares/rateLimiter.js';
import { scholarshipQuerySchema, scholarshipIdParamsSchema } from '~/validations/scholarship/scholarship.validation.js';

const router = Router();

router.get(
  '/',
  authIfPersonalized,
  validate(scholarshipQuerySchema, 'query'),
  scholarshipController.getAll
);

router.get('/featured', scholarshipController.getFeatured);

router.get('/countries', scholarshipController.getCountries);

// :id là UUID hoặc slug
router.get('/:id', optionalAuth, scholarshipController.getById);

// Học bổng tương tự (công khai): kết quả AI có cache, thêm giới hạn lượt vì mỗi lần trượt cache tốn một request AI
router.get('/:id/similar', similarLimiter, validate(scholarshipIdParamsSchema, 'params'), scholarshipController.getSimilar);

// Xét hồ sơ của người đang đăng nhập với điều kiện học bổng: bậc học, GPA, IELTS, quốc tịch, tuổi
router.get('/:id/eligibility', auth, validate(scholarshipIdParamsSchema, 'params'), scholarshipController.getEligibility);

export default router;