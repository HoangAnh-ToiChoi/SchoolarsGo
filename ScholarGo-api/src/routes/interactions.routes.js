import { Router } from 'express';

import interactionController from '~/controllers/interaction/interaction.controller.js';
import { auth } from '~/middlewares/auth.js';
import validate from '~/middlewares/validate.js';
import { viewSchema } from '~/validations/interaction/interaction.validation.js';

const router = Router();

// Trang chi tiết gọi khi người dùng đã đăng nhập mở học bổng; dùng để cá nhân hóa /forYou
router.post('/views', auth, validate(viewSchema), (req, res) => interactionController.recordView(req, res));

export default router;
