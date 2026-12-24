import { getStudentApiConfig } from '~/configs/studentApi.config.js';
import { AUDIT_ACTION, AUDIT_TARGET } from '~/constants/audit.js';
import { AppError, job as jobErrors } from '~/constants/errors.js';
import { ADMIN_JOB, ADMIN_JOB_LABEL, ALL_JOB_STEPS, JOB_KEY_HEADER, JOB_TIMEOUT_MS } from '~/constants/job.js';
import auditLogModel from '~/models/auditLog.model.js';

/** Chạy ngay bản demo một job của ScholarGo-api cho riêng admin đang bấm (để trình bày) rồi ghi nhật ký admin. */
class JobService {
  async run(job, actor) {
    const config = getStudentApiConfig();
    if (!config.enabled) throw new AppError(jobErrors.NOT_CONFIGURED);

    // Chỉ cho chính người bấm: người dùng thật không nhận thông báo hay mail mỗi lần demo
    const body = { userId: actor.id };
    const result = job === ADMIN_JOB.ALL ? await this.#runAll(config, body) : await this.#call(config, job, body);

    const target = { targetType: AUDIT_TARGET.JOB, targetId: null, targetLabel: ADMIN_JOB_LABEL[job] };
    await auditLogModel.record({ actor, action: AUDIT_ACTION.JOB_RUN, details: { job, result }, ...target });
    return result;
  }

  // Lần lượt (không song song): tóm tắt tuần phải chạy sau khi đã báo học bổng mới
  async #runAll(config, body) {
    const result = {};
    for (const step of ALL_JOB_STEPS) result[step] = await this.#call(config, step, body);
    return result;
  }

  // try/catch có chủ ý: ScholarGo-api tắt, hết giờ hay trả lỗi đều quy về một lỗi 502 dễ hiểu cho trang admin
  async #call({ url, key }, job, body) {
    try {
      const response = await fetch(`${url}/api/jobs/${job}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', [JOB_KEY_HEADER]: key },
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(JOB_TIMEOUT_MS),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return payload?.data ?? null;
    } catch (err) {
      console.warn(`[Job] Chạy ${job} thất bại:`, err.message);
      throw new AppError(jobErrors.RUN_FAILED);
    }
  }
}

export default new JobService();
