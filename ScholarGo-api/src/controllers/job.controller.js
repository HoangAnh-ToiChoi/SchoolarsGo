import { getIngestionStatus, triggerIngestion } from '~/jobs/scholarshipScraper.js';
import demoJobService from '~/services/demoJob.service.js';
import weeklyDigestService from '~/services/weeklyDigest.service.js';

// Nút "Chạy ngay" ở trang admin: bản demo cho đúng người bấm, trả kết quả và lỗi về cho người bấm thay vì chỉ ghi log
class JobController {
  async runDeadlineReminders(req, res) {
    return res.success(await demoJobService.remindDeadline(req.body.userId), 'Đã chạy nhắc hạn');
  }

  async runScholarshipAlerts(req, res) {
    return res.success(await demoJobService.alertNewScholarships(req.body.userId), 'Đã chạy báo học bổng mới');
  }

  async sendDigestPreview(req, res) {
    return res.success(await weeklyDigestService.sendPreview(req.body.userId), 'Đã chạy gửi email tóm tắt');
  }

  // Kéo học bổng là lượt thật (không phải bản demo): chạy nền, trang admin hỏi tiến độ qua getIngestionStatus
  triggerIngestion(req, res) {
    return res.success(triggerIngestion(), 'Đã nhận yêu cầu kéo học bổng');
  }

  getIngestionStatus(req, res) {
    return res.success(getIngestionStatus());
  }
}

export default new JobController();
