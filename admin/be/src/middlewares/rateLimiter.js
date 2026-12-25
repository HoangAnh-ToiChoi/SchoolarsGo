import rateLimit from 'express-rate-limit';

import { isProduction } from '~/configs/app.config.js';
import { clientIpKey } from '~/utils/clientIp.js';

const MINUTE_MS = 60 * 1000;

function createLimiter(max, windowMs, message) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: clientIpKey,
    handler: (req, res) => res.error({ statusCode: 429, message, code: 429, errorCode: 'TOO_MANY_REQUESTS' }),
  });
}

const isProd = isProduction();

// Dò mật khẩu nhiều email từ một IP: 20 lần / 15 phút. Sai nhiều lần trên một email đã có loginLock.service lo
const loginLimiter = createLimiter(isProd ? 20 : 500, 15 * MINUTE_MS, 'Quá nhiều yêu cầu đăng nhập, vui lòng thử lại sau.');
const apiLimiter = createLimiter(isProd ? 200 : 1000, MINUTE_MS, 'Quá nhiều yêu cầu, vui lòng thử lại sau.');

export { loginLimiter, apiLimiter };
