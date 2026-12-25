import cron from 'node-cron';

import { VN_TIMEZONE } from '~/constants/time.js';

/** Đặt lịch cron theo giờ Việt Nam, không phụ thuộc múi giờ của server. */
function scheduleVn(expression, task) {
  return cron.schedule(expression, task, { timezone: VN_TIMEZONE });
}

export { scheduleVn };
