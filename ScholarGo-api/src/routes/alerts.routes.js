/** AlertRoutes — theo dõi bộ lọc để nhận thông báo học bổng mới */
import { Router } from 'express';

import alertController from '~/controllers/alert/alert.controller.js';
import { auth } from '~/middlewares/auth.js';
import validate from '~/middlewares/validate.js';
import { alertCreateSchema, alertUpdateSchema, alertIdSchema, alertLimitSchema } from '~/validations/alert/alert.validation.js';

const router = Router();

router.get('/', auth, alertController.getAll);

router.post('/', auth, validate(alertCreateSchema), alertController.create);

// Đứng trước /:id để 'limit' không bị hiểu là id
router.put('/limit', auth, validate(alertLimitSchema), alertController.setLimit);

router.patch('/:id', auth, validate(alertIdSchema, 'params'), validate(alertUpdateSchema), alertController.setEnabled);

router.delete('/:id', auth, validate(alertIdSchema, 'params'), alertController.remove);

export default router;
