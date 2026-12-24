import { JOB_SHORT_LABELS, RUN_ALL_JOB, SKIP_TEXT } from '~/pages/notifications/constants';

const skipText = (code) => SKIP_TEXT[code] ?? 'không có gì để làm';

// Mail tới hộp thư hay nằm trong hàng đợi (worker mỗi phút thử lại)
function mailText(sent) {
  return sent > 0 ? `đã gửi ${sent} mail` : 'không có mail "gửi ngay" (xem Nhật ký gửi mail)';
}

function newScholarshipsText({ candidates, filter, profile, interest, budgetCut, sent }) {
  const cut = budgetCut > 0 ? `, ${budgetCut} bị cắt vì hết ngân sách tuần` : '';
  return `Xét ${candidates} học bổng: ${filter} khớp bộ lọc, ${profile} hợp hồ sơ, ${interest} theo thói quen${cut}; ${mailText(sent)}`;
}

function deadlineText({ simulatedDay, deadline, reminders, sent }) {
  if (reminders === 0) return `Tua tới ${simulatedDay} (hạn ${deadline}) nhưng mốc này đã nhắc rồi`;
  return `Tua tới ${simulatedDay} (hạn ${deadline}): ${reminders} nhắc hạn; ${mailText(sent)}`;
}

function digestText({ filter, profile, interest, sent }) {
  return `Mail tóm tắt gồm ${filter} khớp bộ lọc, ${profile} hợp hồ sơ, ${interest} theo thói quen; ${mailText(sent)}`;
}

const DESCRIBERS = { simulateNewScholarships: newScholarshipsText, simulateDeadline: deadlineText, simulateDigest: digestText };

function describeOne(job, result) {
  if (result?.skipped) return { ok: false, text: `Không chạy: ${skipText(result.skipped)}` };
  if (job === 'flushOutbox') return { ok: true, text: `Hàng đợi: gửi ${result.sent}, hẹn thử lại ${result.retried}, bỏ ${result.failed}` };
  return { ok: true, text: DESCRIBERS[job](result) };
}

/** Kết quả mô phỏng → { ok, text } để báo cho người bấm. */
export function describeJobResult(job, result) {
  if (job !== RUN_ALL_JOB) return describeOne(job, result);

  // Ghi rõ từng việc: lúc trình bày thấy ngay vì sao một việc ra 0 (hết ngân sách, mốc đã nhắc…)
  const entries = Object.entries(result ?? {});
  const parts = entries.map(([key, value]) => ({ key, ...describeOne(key, value) }));
  const text = parts.map(({ key, text: line }) => `${JOB_SHORT_LABELS[key]}: ${line}`).join('\n');
  return { ok: parts.some(part => part.ok), text };
}
