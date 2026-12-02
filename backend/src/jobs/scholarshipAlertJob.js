import cron from 'node-cron';

import alertMatchService from '~/services/alertMatch.service.js';

const TIMEZONE = 'Asia/Ho_Chi_Minh';

/** Báo học bổng mới cho người theo dõi. Lỗi chỉ ghi log: học bổng chưa đánh dấu nên lượt sau xét lại. */
async function runScholarshipAlerts() {
  try {
    const { checked, notified } = await alertMatchService.notifyNewScholarships();
    console.info(`[Alert] Đã xét ${checked} học bổng mới, tạo ${notified} thông báo`);
  } catch (e) {
    console.error('[Alert] Lỗi khi so khớp theo dõi:', e.message);
  }
}

function startScholarshipAlertJob() {
  // Mỗi giờ, phút 40: bắt học bổng admin thêm tay và lượt kéo từ GitHub Actions chưa kịp báo
  cron.schedule('40 * * * *', runScholarshipAlerts, { timezone: TIMEZONE });
  console.info('[Alert] Cron đã đăng ký: báo học bổng mới theo bộ lọc mỗi giờ, phút 40');
}

export { startScholarshipAlertJob, runScholarshipAlerts };
