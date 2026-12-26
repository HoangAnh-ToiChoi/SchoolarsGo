import { Router } from 'express';

import internalController from '~/controllers/internal/internal.controller.js';
import requireInternalKey from '~/middlewares/requireInternalKey.js';
import validate from '~/middlewares/validate.js';
import { scholarshipChangesQuerySchema } from '~/validations/internal/internal.validation.js';

// Chỉ cho laptop chatbot (khóa riêng INTERNAL_KEY), không cho người dùng: laptop không giữ khóa Supabase nào
const router = Router();

router.use(requireInternalKey);

router.get('/scholarships/changes', validate(scholarshipChangesQuerySchema, 'query'), internalController.scholarshipChanges);

export default router;
