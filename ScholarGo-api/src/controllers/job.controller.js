import { getIngestionStatus, triggerIngestion } from '~/jobs/scholarshipScraper.js';
import simulationService from '~/services/simulation.service.js';

// Nút ở trang admin: mô phỏng chạy code thật cho đúng người bấm, trả kết quả về cho người bấm thay vì chỉ ghi log
class JobController {
  async simulateNewScholarships(req, res) {
    return res.success(await simulationService.newScholarships(req.body.userId), 'Đã mô phỏng học bổng mới');
  }

  async simulateDeadline(req, res) {
    return res.success(await simulationService.deadline(req.body.userId), 'Đã mô phỏng tới hạn');
  }

  async simulateDigest(req, res) {
    return res.success(await simulationService.digest(req.body.userId), 'Đã mô phỏng mail tóm tắt');
  }

  async flushOutbox(req, res) {
    return res.success(await simulationService.flushOutbox(), 'Đã gửi hàng đợi mail');
  }

  // Kéo học bổng là lượt thật: chạy nền, trang admin hỏi tiến độ qua getIngestionStatus
  triggerIngestion(req, res) {
    return res.success(triggerIngestion(), 'Đã nhận yêu cầu kéo học bổng');
  }

  getIngestionStatus(req, res) {
    return res.success(getIngestionStatus());
  }
}

export default new JobController();
