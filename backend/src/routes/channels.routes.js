/** ChannelsRoutes — vé nghe kênh Realtime riêng của người dùng */
import { Router } from 'express';

import channelController from '~/controllers/channel.controller.js';
import { auth } from '~/middlewares/auth.js';

const router = Router();

router.get('/user', auth, channelController.getUser);

export default router;
