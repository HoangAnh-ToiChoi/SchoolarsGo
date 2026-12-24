import { getIngestionStatus, triggerIngestion } from '~/jobs/scholarshipScraper.js';
import mailService from '~/services/notification/mail.service.js';
import simulationService from '~/services/notification/simulation.service.js';

// Nút ở trang admin: mô phỏng chạy code thật cho đúng người bấm, trả kết quả về cho người bấm thay vì chỉ ghi log
class JobController {
  async simulateSunday(req, res) {
    const result = await simulationService.sunday(req.body.userId);
    mailService.sendSoon(); // không await: trả kết quả ngay, mail gửi nền
    return res.success(result, 'Đã mô phỏng báo học bổng mới Chủ nhật');
  }

  async simulateDeadline(req, res) {
    const result = await simulationService.deadline(req.body.userId);
    mailService.sendSoon(); // không await: trả kết quả ngay, mail gửi nền
    return res.success(result, 'Đã mô phỏng nhắc hạn');
  }

  async simulateComeback(req, res) {
    const result = await simulationService.comeback(req.body.userId);
    mailService.sendSoon(); // không await: trả kết quả ngay, mail gửi nền
    return res.success(result, 'Đã mô phỏng mời quay lại');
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
