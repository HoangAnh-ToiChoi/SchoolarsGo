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
}

export default new JobController();
