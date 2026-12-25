import { getStudentApiConfig } from '~/configs/studentApi.config.js';
import { AUDIT_ACTION, AUDIT_TARGET } from '~/constants/audit.js';
import { AppError, job as jobErrors } from '~/constants/errors.js';
import { ADMIN_JOB, ADMIN_JOB_LABEL, ALL_JOB_STEPS, JOB_KEY_HEADER, JOB_STEP_FAILED, JOB_TIMEOUT_MS } from '~/constants/job.js';
import auditLogModel from '~/models/auditLog.model.js';

/** Bảo ScholarGo-api chạy ngay một job (mô phỏng cho riêng admin đang bấm, gửi hàng đợi mail, hoặc lượt kéo học bổng thật) rồi ghi nhật ký admin. */
class JobService {
  async run(job, actor) {
    const config = this.#getConfig();

    // Mô phỏng chỉ cho chính người bấm: người dùng thật không nhận thông báo hay mail mỗi lần trình bày
    const body = { userId: actor.id };
    const result = job === ADMIN_JOB.ALL ? await this.#runAll(config, body) : await this.#call(config, job, body);

    const target = { targetType: AUDIT_TARGET.JOB, targetId: null, targetLabel: ADMIN_JOB_LABEL[job] };
    await auditLogModel.record({ actor, action: AUDIT_ACTION.JOB_RUN, details: { job, result }, ...target });
    return result;
  }

  /** Lượt kéo đang chạy tới đâu. Chỉ đọc nên không ghi nhật ký. */
  async getIngestionStatus() {
    return this.#call(this.#getConfig(), ADMIN_JOB.INGESTION);
  }

  #getConfig() {
    const config = getStudentApiConfig();
    if (!config.enabled) throw new AppError(jobErrors.NOT_CONFIGURED);
    return config;
  }

  // Lần lượt (không song song): "mời quay lại" bỏ qua học bổng vừa báo ở lượt Chủ nhật
  async #runAll(config, body) {
    const result = {};
    for (const step of ALL_JOB_STEPS) result[step] = await this.#runStep(config, step, body);

    const isAllFailed = ALL_JOB_STEPS.every(step => result[step]?.skipped === JOB_STEP_FAILED);
    if (isAllFailed) throw new AppError(jobErrors.RUN_FAILED);
    return result;
  }

  // try/catch có chủ ý: một bước lỗi (vd. dịch vụ AI đang ngủ làm hết giờ) không được làm mất mail của hai bước còn lại
  async #runStep(config, step, body) {
    try {
      return await this.#call(config, step, body);
    } catch {
      return { skipped: JOB_STEP_FAILED };
    }
  }

  // Có body là POST (chạy job), không có là GET (hỏi trạng thái).
  // try/catch có chủ ý: ScholarGo-api tắt, hết giờ hay trả lỗi đều quy về một lỗi 502 dễ hiểu cho trang admin
  async #call({ url, key }, job, body) {
    try {
      const response = await fetch(`${url}/api/jobs/${job}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json', [JOB_KEY_HEADER]: key },
        body: body && JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(JOB_TIMEOUT_MS),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return payload?.data ?? null;
    } catch (err) {
      console.warn(`[Job] Gọi ${job} thất bại:`, err.message);
      throw new AppError(jobErrors.RUN_FAILED);
    }
  }
}

export default new JobService();
