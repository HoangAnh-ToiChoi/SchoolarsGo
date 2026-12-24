import { JOB_SHORT_LABELS, RUN_ALL_JOB, SKIP_TEXT } from '~/pages/notifications/constants';

const skipText = (code) => SKIP_TEXT[code] ?? 'không có gì để làm';

// Mô phỏng chỉ xếp mail vào hàng đợi: server tự gửi trong vòng một phút
function mailText(mailed) {
  return mailed > 0 ? `đã xếp ${mailed} mail vào hàng đợi, tới hộp thư trong khoảng một phút` : 'không có mail (kênh của bạn là "Chỉ chuông")';
}

function levelText(label, count, skipped) {
  return skipped ? `${label}: 0, ${skipText(skipped)}` : `${label}: ${count} thông báo`;
}

// Hết học bổng mới để báo: gửi lại mail của học bổng đã báo
function resentText(resent, mailed) {
  return `Không còn cái mới, gửi lại mail của ${resent} học bổng đã báo; ${mailText(mailed)}`;
}

function describeSunday({ candidates, filter, profile, mailed, cut, filterSkipped, profileSkipped, resent }) {
  if (resent) return { ok: true, text: resentText(resent, mailed) };

  const created = filter + profile;
  // Mức 2 còn trần riêng 5 gợi ý / tuần: chạm trần thì cũng về mã no_match
  const profileNote = profileSkipped === 'no_match' ? ' hoặc đã đủ 5 gợi ý tuần này' : '';
  const parts = [
    `Xét ${candidates} học bổng`,
    levelText('Khớp bộ lọc', filter, filterSkipped),
    levelText('Hợp hồ sơ', profile, profileSkipped) + profileNote,
  ];
  if (cut > 0) parts.push(`${cut} bị bỏ vì quá số thông báo tối đa mỗi tuần`);
  const mail = created > 0 ? `; ${mailText(mailed)}` : '';
  return { ok: created > 0, text: parts.join('. ') + mail };
}

function describeDeadline({ created, mailed, simulatedDay, deadline, visibleInBell, resent }) {
  if (resent) return { ok: true, text: resentText(resent, mailed) };

  const bell = visibleInBell ? 'chuông đã hiện' : 'chuông chưa hiện vì hạn thật còn xa';
  return { ok: true, text: `Tua tới ${simulatedDay} (hạn ${deadline}): tạo ${created} nhắc hạn, ${bell}; ${mailText(mailed)}` };
}

function describeComeback({ created, mailed, belowMinScore }) {
  const note = belowMinScore ? ' (có học bổng chưa đủ điểm, lịch thật sẽ không gửi)' : '';
  return { ok: true, text: `Gợi ý ${created} học bổng trên chuông${note}; ${mailText(mailed)}` };
}

function describeFlush({ claimed, sent, retried, failed }) {
  if (claimed === 0) return { ok: false, text: 'Hàng đợi đang trống, không có mail nào chờ gửi' };
  return { ok: sent > 0, text: `Hàng đợi: gửi ${sent}, hẹn thử lại ${retried}, bỏ ${failed}` };
}

const DESCRIBERS = {
  simulateSunday: describeSunday,
  simulateDeadline: describeDeadline,
  simulateComeback: describeComeback,
  flushOutbox: describeFlush,
};

function describeOne(job, result) {
  if (!result || result.skipped) return { ok: false, text: `Không tạo gì: ${skipText(result?.skipped)}` };
  return DESCRIBERS[job](result);
}

/** Kết quả mô phỏng → { ok, text } để báo cho người bấm: tạo được gì, hoặc vì sao không. */
export function describeJobResult(job, result) {
  if (job !== RUN_ALL_JOB) return describeOne(job, result);

  const entries = Object.entries(result ?? {});
  const parts = entries.map(([key, value]) => ({ key, ...describeOne(key, value) }));
  const text = parts.map(({ key, text: line }) => `${JOB_SHORT_LABELS[key]}: ${line}`).join('\n');
  return { ok: parts.some(part => part.ok), text };
}
