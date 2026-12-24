import notificationPipelineService from '~/services/notificationPipeline.service.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

/** Đưa học bổng mới qua luồng thông báo (mức 1, 2, 3). Lỗi chỉ ghi log: học bổng chưa đánh dấu nên lượt sau xét lại. */
async function runScholarshipAlerts() {
  try {
    const { checked, filter, profile, interest } = await notificationPipelineService.runScheduled();
    console.info(`[Pipeline] Đã xét ${checked} học bổng mới: ${filter} khớp bộ lọc, ${profile} hợp hồ sơ, ${interest} theo thói quen`);
  } catch (e) {
    console.error('[Pipeline] Lỗi khi chạy luồng thông báo:', e.message);
  }
}

function startScholarshipAlertJob() {
  // Mỗi giờ, phút 40: bắt học bổng admin thêm tay và lượt kéo từ GitHub Actions chưa kịp báo
  scheduleVn('40 * * * *', runScholarshipAlerts);
}

export { startScholarshipAlertJob, runScholarshipAlerts };
