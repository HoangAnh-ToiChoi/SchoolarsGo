import 'dotenv/config';

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';

import { isProduction } from '~/configs/app.config.js';
import { corsOrigin } from '~/configs/cors.config.js';
import { getTrustProxy } from '~/configs/jwt.config.js';
import { requireAdmin } from '~/middlewares/auth.js';
import checkOrigin from '~/middlewares/checkOrigin.js';
import { apiLimiter } from '~/middlewares/rateLimiter.js';
import errorHandleController from '~/controllers/errorHandle.controller.js';
import healthController from '~/controllers/health.controller.js';
import responseController from '~/controllers/response.controller.js';
import adminRoutes from '~/routes/index.js';
import authRoutes from '~/routes/public/auth.routes.js';

const app = express();

app.set('trust proxy', getTrustProxy());
app.use(responseController.attach);
app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  // Express 5: req.body là undefined khi request không có body
  req.body ??= {};
  // Dữ liệu quản trị không được nằm lại trong cache trình duyệt hay proxy
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(cookieParser());
app.use(checkOrigin);
app.use(morgan(isProduction() ? 'combined' : 'dev'));

app.get('/api/health', healthController.check);
app.use('/api', apiLimiter);
// Chỉ /api/auth là mở; mọi file trong routes/ tự động nằm sau requireAdmin, thêm route mới không thể quên phân quyền
app.use('/api/auth', authRoutes);
app.use('/api', requireAdmin, adminRoutes);

app.use(errorHandleController.notFound);
app.use(errorHandleController.handle);

export default app;
