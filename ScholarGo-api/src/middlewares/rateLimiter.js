import rateLimit from 'express-rate-limit';

import { getCvDailyLimit } from '~/configs/cv.config.js';
import { CV_RATE_WINDOW_MS } from '~/constants/cv.js';
import { cv as cvErrors } from '~/constants/errors.js';
import { clientIpKey } from '~/utils/clientIp.js';
import { isProduction } from '~/configs/app.config.js';

const createLimiter = (maxRequests, windowSeconds, message, options = {}) => {
  return rateLimit({
    windowMs: windowSeconds * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => res.error({ statusCode: 429, message, code: 429, errorCode: 'TOO_MANY_REQUESTS' }),
    keyGenerator: clientIpKey,
    ...options,
  });
};

const isProd = isProduction();

// Mỗi route auth một bộ đếm riêng (R15): trước đây 4 route dùng chung một bộ theo IP, nên đăng nhập sai 5 lần
// là cả IP (ký túc xá, quán cà phê dùng chung NAT) không đăng ký hay lấy lại mật khẩu được nữa.
// Bộ đếm nằm trong RAM của tiến trình: đủ cho 1 instance Render; chạy nhiều instance thì cần store dùng chung.

// Chạy trước validate nên tự chuẩn hóa email giống auth.validation
function ipAndEmailKey(req) {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  return `${clientIpKey(req)}|${email}`;
}

// Đăng nhập sai nhiều lần theo từng email không đếm ở đây: đã có khóa tăng dần lưu trong DB (services/auth/loginLock.service.js).
// Bộ đếm IP + email cũ (5 lần / 15 phút) bị bỏ vì khóa người dùng ở lần sai thứ 5, sớm hơn ngưỡng 10 của luật mới.

// Chặn dò mật khẩu trên nhiều email từ một IP: 50 lần / 15 phút (production)
const loginIpLimiter = isProd
  ? createLimiter(50, 15 * 60, 'Quá nhiều yêu cầu đăng nhập từ địa chỉ này, vui lòng thử lại sau.')
  : createLimiter(1000, 60, 'Quá nhiều yêu cầu đăng nhập.');

// Đăng ký: production 10 lần / giờ / IP
const registerLimiter = isProd
  ? createLimiter(10, 60 * 60, 'Quá nhiều yêu cầu đăng ký, vui lòng thử lại sau.')
  : createLimiter(200, 60, 'Quá nhiều yêu cầu đăng ký.');

// Chặn một IP gửi mail đặt lại mật khẩu hàng loạt bằng cách đổi email: 20 lần / giờ (production)
const forgotPasswordIpLimiter = isProd
  ? createLimiter(20, 60 * 60, 'Quá nhiều yêu cầu đặt lại mật khẩu từ địa chỉ này, vui lòng thử lại sau.')
  : createLimiter(1000, 60, 'Quá nhiều yêu cầu đặt lại mật khẩu.');

// Quên mật khẩu (gửi email): production 5 lần / giờ cho mỗi cặp IP + email; đặt lại bằng token: 10 lần / 15 phút / IP
const forgotPasswordLimiter = isProd
  ? createLimiter(5, 60 * 60, 'Quá nhiều yêu cầu đặt lại mật khẩu, vui lòng thử lại sau.', { keyGenerator: ipAndEmailKey })
  : createLimiter(200, 60, 'Quá nhiều yêu cầu đặt lại mật khẩu.');
const resetPasswordLimiter = isProd
  ? createLimiter(10, 15 * 60, 'Quá nhiều yêu cầu đặt lại mật khẩu, vui lòng thử lại sau.')
  : createLimiter(200, 60, 'Quá nhiều yêu cầu đặt lại mật khẩu.');

// API chung: production 100 lần / phút, dev 500 lần / phút
const apiLimiter = isProd
  ? createLimiter(100, 60, 'Quá nhiều yêu cầu, vui lòng thử lại sau.')
  : createLimiter(500, 60, 'Quá nhiều yêu cầu, vui lòng thử lại sau.');

// Xác minh email: 20 lần / 15 phút / IP (chặn đoán token). Gửi lại mail: 3 lần / 15 phút / IP + email (không spam hộp thư người khác)
const verifyEmailLimiter = createLimiter(isProd ? 20 : 200, 15 * 60, 'Quá nhiều yêu cầu xác minh, vui lòng thử lại sau.');
const resendVerificationLimiter = createLimiter(isProd ? 3 : 100, 15 * 60, 'Bạn đã yêu cầu gửi lại quá nhiều lần, vui lòng thử lại sau 15 phút.', {
  keyGenerator: ipAndEmailKey,
});

// Đổi mật khẩu: 10 lần / 15 phút / người dùng (đã đăng nhập, nên đếm theo tài khoản, không theo IP)
const changePasswordLimiter = createLimiter(10, 15 * 60, 'Quá nhiều lần đổi mật khẩu, vui lòng thử lại sau.', { keyGenerator: req => req.user.id });

// Tải lên 20 lần / phút, làm mới phiên 30 lần / 15 phút
const uploadLimiter = createLimiter(20, 60, 'Quá nhiều yêu cầu tải lên, vui lòng thử lại sau.');
const refreshLimiter = createLimiter(30, 15 * 60, 'Quá nhiều yêu cầu làm mới phiên, vui lòng thử lại sau.');
// Học bổng tương tự: công khai và có thể gọi dịch vụ AI, 30 lần / phút / IP (một người xem nhiều trang vẫn đủ)
const similarLimiter = createLimiter(30, 60, 'Quá nhiều yêu cầu, vui lòng thử lại sau.');
// Link hủy mail gợi ý (công khai): 20 lần / 15 phút / IP, chặn dò token
const unsubscribeLimiter = createLimiter(20, 15 * 60, 'Quá nhiều yêu cầu, vui lòng thử lại sau.');
// Gợi ý: mỗi lần gửi tới 200 học bổng sang dịch vụ AI. 10 lần / phút / người dùng (dev rộng hơn để chạy test). Cần chạy sau auth
const recommendLimiter = createLimiter(isProd ? 10 : 100, 60, 'Bạn lấy gợi ý quá nhanh, vui lòng thử lại sau một phút.', {
  keyGenerator: req => req.user.id,
});

// Đọc CV tốn lượt Gemini: giới hạn / ngày / người theo configs/cv.config.js. Cần chạy sau auth để có req.user.
const cvLimiter = rateLimit({
  windowMs: CV_RATE_WINDOW_MS,
  max: getCvDailyLimit(),
  // Lỗi phía hệ thống (Gemini quá tải, quá giờ: 5xx) không trừ lượt của người dùng; file sai (4xx) vẫn trừ
  skipFailedRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode < 500,
  keyGenerator: req => req.user.id,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.error({ statusCode: cvErrors.LIMIT_REACHED.statusCode, message: cvErrors.LIMIT_REACHED.message, code: cvErrors.LIMIT_REACHED.statusCode, errorCode: cvErrors.LIMIT_REACHED.code }),
});

export {
  loginIpLimiter,
  registerLimiter,
  forgotPasswordIpLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  changePasswordLimiter,
  apiLimiter,
  uploadLimiter,
  refreshLimiter,
  cvLimiter,
  similarLimiter,
  unsubscribeLimiter,
  verifyEmailLimiter,
  resendVerificationLimiter,
  recommendLimiter,
  createLimiter,
};