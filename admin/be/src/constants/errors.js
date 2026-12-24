const authorization = Object.freeze({
  ACCESS_TOKEN_MISSING: { statusCode: 401, code: 'ACCESS_TOKEN_MISSING', message: 'Vui lòng đăng nhập để tiếp tục.' },
  ACCESS_TOKEN_EXPIRED: { statusCode: 401, code: 'ACCESS_TOKEN_EXPIRED', message: 'Phiên đăng nhập đã hết hạn.' },
  ACCESS_TOKEN_INVALID: { statusCode: 401, code: 'ACCESS_TOKEN_INVALID', message: 'Access token không hợp lệ.' },
  REFRESH_TOKEN_MISSING: { statusCode: 401, code: 'REFRESH_TOKEN_MISSING', message: 'Thiếu refresh token.' },
  REFRESH_TOKEN_EXPIRED: { statusCode: 401, code: 'REFRESH_TOKEN_EXPIRED', message: 'Refresh token đã hết hạn.' },
  REFRESH_TOKEN_INVALID: { statusCode: 401, code: 'REFRESH_TOKEN_INVALID', message: 'Refresh token không hợp lệ.' },
  REFRESH_TOKEN_REUSED: { statusCode: 401, code: 'REFRESH_TOKEN_REUSED', message: 'Refresh token đã được sử dụng lại.' },
  REFRESH_RACE: { statusCode: 409, code: 'REFRESH_RACE', message: 'Phiên đăng nhập đang được làm mới ở tab khác.' },
  SESSION_REVOKED: { statusCode: 401, code: 'SESSION_REVOKED', message: 'Phiên đăng nhập đã bị thu hồi.' },
  ACCOUNT_LOCKED: { statusCode: 403, code: 'ACCOUNT_LOCKED', message: 'Tài khoản đã bị khóa.' },
  INVALID_CREDENTIALS: { statusCode: 401, code: 'INVALID_CREDENTIALS', message: 'Email hoặc mật khẩu không đúng.' },
  GOOGLE_NOT_CONFIGURED: { statusCode: 503, code: 'GOOGLE_NOT_CONFIGURED', message: 'Chưa cấu hình đăng nhập Google (GOOGLE_CLIENT_ID).' },
  GOOGLE_TOKEN_INVALID: { statusCode: 401, code: 'GOOGLE_TOKEN_INVALID', message: 'Không xác thực được tài khoản Google, vui lòng thử lại.' },
  GOOGLE_NOT_ADMIN: {
    statusCode: 403,
    code: 'GOOGLE_NOT_ADMIN',
    message: 'Tài khoản Google này chưa có quyền quản trị. Hãy đăng nhập Google ở web ScholarsGo trước, rồi nhờ admin cấp quyền.',
  },
  LOGIN_BLOCKED: { statusCode: 403, code: 'LOGIN_BLOCKED', message: 'Email đã bị khóa vì đăng nhập sai quá nhiều lần. Hãy đặt lại mật khẩu ở trang ScholarsGo để mở khóa.' },
  loginTempLocked: retryAfterSeconds => ({
    statusCode: 429,
    code: 'LOGIN_TEMP_LOCKED',
    message: `Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${Math.ceil(retryAfterSeconds / 60)} phút.`,
    details: { retry_after_seconds: retryAfterSeconds },
  }),
  invalidCredentialsWarning: ({ attemptsLeft, willBlock, lockMinutes }) => ({
    statusCode: 401,
    code: 'INVALID_CREDENTIALS',
    message: willBlock
      ? `Email hoặc mật khẩu không đúng. Còn ${attemptsLeft} lần thử, sai nữa email sẽ bị khóa hẳn.`
      : `Email hoặc mật khẩu không đúng. Còn ${attemptsLeft} lần thử, sai nữa sẽ bị khóa ${lockMinutes} phút.`,
    details: { attempts_left: attemptsLeft, will_block: willBlock, lock_minutes: lockMinutes },
  }),
  LOGIN_REQUIRED: { statusCode: 401, code: 'UNAUTHORIZED', message: 'Vui lòng đăng nhập để tiếp tục' },
  FORBIDDEN: { statusCode: 403, code: 'FORBIDDEN', message: 'Không có quyền truy cập' },
  ORIGIN_NOT_ALLOWED: { statusCode: 403, code: 'ORIGIN_NOT_ALLOWED', message: 'Nguồn gửi yêu cầu không được phép.' },
});

const common = Object.freeze({
  INTERNAL_SERVER_ERROR: { statusCode: 500, code: 'INTERNAL_SERVER_ERROR', message: 'Lỗi máy chủ, vui lòng thử lại sau' },
  VALIDATION_ERROR: { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ' },
  MALFORMED_JSON: { statusCode: 400, code: 'MALFORMED_JSON', message: 'Request body không phải JSON hợp lệ' },
  PAYLOAD_TOO_LARGE: { statusCode: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Dữ liệu gửi lên quá lớn.' },
  ROUTE_NOT_FOUND: { statusCode: 404, code: 'ROUTE_NOT_FOUND', message: 'Endpoint not found' },
});

// Mã lỗi của Postgres (khóa là SQLSTATE)
const postgres = Object.freeze({
  23505: { statusCode: 409, code: 'DUPLICATE_ENTRY', message: 'Dữ liệu đã tồn tại' },
  23503: { statusCode: 400, code: 'INVALID_REFERENCE', message: 'Tham chiếu không hợp lệ' },
  '22P02': { statusCode: 400, code: 'INVALID_DATA_FORMAT', message: 'Dữ liệu có định dạng không hợp lệ' },
  // Chuỗi chứa ký tự \0: Postgres không lưu được, là lỗi của client
  22021: { statusCode: 400, code: 'INVALID_DATA_FORMAT', message: 'Dữ liệu có ký tự không hợp lệ' },
});

const health = Object.freeze({
  DB_TIMEOUT: { statusCode: 503, code: 'DB_TIMEOUT', message: 'DB không trả lời' },
  DB_DOWN: { statusCode: 503, code: 'SERVICE_UNAVAILABLE', message: 'Dịch vụ tạm thời không truy cập được cơ sở dữ liệu' },
});

const user = Object.freeze({
  NOT_FOUND: { statusCode: 404, code: 'USER_NOT_FOUND', message: 'Không tìm thấy người dùng' },
  SELF_MODIFICATION_FORBIDDEN: { statusCode: 400, code: 'SELF_MODIFICATION_FORBIDDEN', message: 'Không thể tự đổi quyền hoặc khóa chính mình' },
  LAST_ADMIN: { statusCode: 409, code: 'LAST_ADMIN', message: 'Phải còn ít nhất một quản trị viên đang hoạt động' },
});

const session = Object.freeze({
  NOT_FOUND: { statusCode: 404, code: 'SESSION_NOT_FOUND', message: 'Phiên không tồn tại hoặc đã đăng xuất' },
  CURRENT_SESSION: { statusCode: 400, code: 'CURRENT_SESSION', message: 'Đây là phiên bạn đang dùng. Hãy bấm Đăng xuất' },
});

const scholarship = Object.freeze({
  NOT_FOUND: { statusCode: 404, code: 'SCHOLARSHIP_NOT_FOUND', message: 'Không tìm thấy học bổng hoặc học bổng đã bị xóa' },
  unknownColumn: column => ({ statusCode: 400, code: 'UNKNOWN_COLUMN', message: `Trường "${column}" không được phép ghi` }),
});

const job = Object.freeze({
  NOT_CONFIGURED: { statusCode: 503, code: 'JOB_NOT_CONFIGURED', message: 'Chưa cấu hình STUDENT_API_URL / JOB_TRIGGER_KEY cho admin server' },
  RUN_FAILED: { statusCode: 502, code: 'JOB_RUN_FAILED', message: 'Server web sinh viên không chạy được job, xem log ScholarGo-api' },
});

/** Lỗi nghiệp vụ. Chỉ tạo từ định nghĩa ở file này: throw new AppError(user.NOT_FOUND). */
class AppError extends Error {
  constructor({ statusCode, code, message, details = null }) {
    super(message);

    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;
    this.errorCode = code;
    this.details = details;
  }
}

export { authorization, common, postgres, health, user, session, scholarship, job, AppError };
