import { Router } from 'express';

import statsController from '~/controllers/stats.controller.js';

const router = Router();

router.get('/summary', statsController.summary);
router.get('/charts', statsController.charts);

export default router;
