import { Router } from 'express';

import userController from '~/controllers/user.controller.js';
import validate from '~/middlewares/validate.js';
import { idParamsSchema, userListSchema } from '~/validations/list.validation.js';
import { changeRoleSchema, changeStatusSchema } from '~/validations/user.validation.js';

const router = Router();
const validId = validate(idParamsSchema, 'params');

router.get('/', validate(userListSchema, 'query'), userController.list);
router.patch('/:id/role', validId, validate(changeRoleSchema), userController.changeRole);
router.patch('/:id/status', validId, validate(changeStatusSchema), userController.changeStatus);
router.post('/:id/unlockLogin', validId, userController.unlockLogin);

export default router;
