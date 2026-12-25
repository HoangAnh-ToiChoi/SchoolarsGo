// Môi trường chạy của admin server (chỉ thư mục configs/ đọc process.env)
const DEFAULT_PORT = 3001;

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

function getNodeEnv() {
  return process.env.NODE_ENV || 'development';
}

function getPort() {
  return Number(process.env.PORT) || DEFAULT_PORT;
}

// Không có DSN thì không gửi lỗi lên Sentry (dev, test)
function getSentryDsn() {
  return process.env.SENTRY_DSN || null;
}

export { isProduction, getNodeEnv, getPort, getSentryDsn };
