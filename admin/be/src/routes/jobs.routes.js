import { Router } from 'express';

import jobController from '~/controllers/job.controller.js';
import validate from '~/middlewares/validate.js';
import { jobParamsSchema } from '~/validations/job.validation.js';

const router = Router();

router.get('/ingestion/status', jobController.getIngestionStatus);
router.post('/:job/run', validate(jobParamsSchema, 'params'), jobController.run);

export default router;
