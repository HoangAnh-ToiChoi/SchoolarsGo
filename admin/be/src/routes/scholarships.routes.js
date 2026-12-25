import { Router } from 'express';

import scholarshipController from '~/controllers/scholarship.controller.js';
import validate from '~/middlewares/validate.js';
import { idParamsSchema, scholarshipListSchema } from '~/validations/list.validation.js';
import { createScholarshipSchema, setFeaturedSchema, updateScholarshipSchema } from '~/validations/scholarship.validation.js';

const router = Router();
const validId = validate(idParamsSchema, 'params');

router.get('/', validate(scholarshipListSchema, 'query'), scholarshipController.list);
router.get('/:id', validId, scholarshipController.getById);
router.post('/', validate(createScholarshipSchema), scholarshipController.create);
router.patch('/:id', validId, validate(updateScholarshipSchema), scholarshipController.update);
router.patch('/:id/featured', validId, validate(setFeaturedSchema), scholarshipController.setFeatured);
router.delete('/:id', validId, scholarshipController.remove);

export default router;
