/** ChannelsRoutes — vé nghe kênh Realtime riêng của người dùng */
import { Router } from 'express';

import channelController from '~/controllers/channel/channel.controller.js';
import { auth } from '~/middlewares/auth.js';
import { requireRealtime } from '~/middlewares/requireRealtime.js';

const router = Router();

// requireRealtime đứng trước auth: chưa bật kênh thì không tốn truy vấn phiên
router.get('/user', requireRealtime, auth, channelController.getUser);

export default router;
