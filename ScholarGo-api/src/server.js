import 'dotenv/config';
import * as Sentry from '@sentry/node';

import { scrubSentryEvent } from '~/utils/scrubSentryEvent.js';
import { getSentryDsn, getNodeEnv, getPort, isProduction } from '~/configs/app.config.js';

if (getSentryDsn()) {
  Sentry.init({
    dsn: getSentryDsn(),
    environment: getNodeEnv(),
    tracesSampleRate: isProduction() ? 0.2 : 1.0,
    sendDefaultPii: false, // không gửi IP, cookie phiên lên bên thứ ba
    beforeSend: scrubSentryEvent,
    beforeSendTransaction: scrubSentryEvent,
  });
}

// Nạp app SAU Sentry.init: import tĩnh của ESM chạy trước code nên Sentry sẽ không kịp theo dõi express, http, pg
const { default: app } = await import('./app.js');
const { startJobs } = await import('./jobs/index.js');
const { isInAppCronEnabled } = await import('./configs/jobTrigger.config.js');
const { pool } = await import('./configs/database.config.js');
const { SHUTDOWN_TIMEOUT_MS } = await import('./constants/health.js');

const PORT = getPort();

const server = app.listen(PORT, function onServerStarted() {
  if (isInAppCronEnabled()) startJobs();
});

process.on('SIGTERM', shutdownServer);
process.on('SIGINT', shutdownServer);

// Ngừng nhận request mới, chờ request đang chạy xong rồi đóng pool DB. Kết nối keep-alive đang rảnh
// giữ server.close() chờ mãi nên đóng ngay; quá SHUTDOWN_TIMEOUT_MS thì thoát hẳn để Render không phải kill
function shutdownServer() {
  const forceExit = setTimeout(function onShutdownTimeout() {
    console.error('Shutdown quá hạn, thoát ngay');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  server.close(async function onServerClosed() {
    await pool.end();
    process.exit(0);
  });
  server.closeIdleConnections();
}
