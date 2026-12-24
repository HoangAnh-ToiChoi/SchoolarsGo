import { JOB_SHORT_LABELS, RUN_ALL_JOB, SKIP_TEXT, SOURCE_TEXT } from '~/pages/notifications/constants';

const skipText = (result) => SKIP_TEXT[result?.skipped] ?? 'chưa gửi được email';
const MAIL_QUEUED = 'Mail đang gửi, vài giây nữa xem hộp thư (không thấy thì xem log ScholarGo-api)';

// Một job: câu "đã làm gì" (thông báo vào chuông) — phần mail ghép sau
function doneText(job, result) {
  if (job === 'deadlineReminders') return result?.scholarship ? `Đã nhắc "${result.scholarship}" (còn ${result.daysLeft} ngày)` : '';
  if (job === 'scholarshipAlerts') return result?.filter ? `Đã báo ${result.filter} học bổng mức 1 ${SOURCE_TEXT[result.source] ?? ''}, ${result.profile} mức 2` : '';
  return result?.mailQueued ? `Gom ${result.filter} khớp theo dõi, ${result.profile} hợp hồ sơ` : '';
}

function describeOne(job, result) {
  const done = doneText(job, result);
  if (result?.mailQueued) return { ok: true, text: `${done || 'Xong'}. ${MAIL_QUEUED}` };
  return { ok: false, text: done ? `${done}, nhưng chưa gửi mail: ${skipText(result)}` : `Chưa chạy được: ${skipText(result)}` };
}

/** Kết quả chạy job → { ok, text } để báo cho người bấm. Mail gửi nền nên chỉ biết đã xếp gửi, không biết đã tới. */
export function describeJobResult(job, result) {
  if (job !== RUN_ALL_JOB) return describeOne(job, result);

  const entries = Object.entries(result ?? {});
  const failed = entries.filter(([, value]) => !value?.mailQueued);
  if (failed.length === 0) return { ok: true, text: `Đang gửi ${entries.length} mail: ${entries.map(([key]) => JOB_SHORT_LABELS[key]).join(', ')}. ${MAIL_QUEUED}` };
  const reasons = failed.map(([key, value]) => `${JOB_SHORT_LABELS[key]} (${skipText(value)})`).join('; ');
  return { ok: false, text: `Đang gửi ${entries.length - failed.length}/${entries.length} mail. Không gửi: ${reasons}` };
}
