import { JOB_SHORT_LABELS, RUN_ALL_JOB, SKIP_TEXT } from '~/pages/notifications/constants';

const skipText = (code) => SKIP_TEXT[code] ?? 'không có gì để làm';

// Mô phỏng xếp mail vào hàng đợi rồi server gửi ngay ở nền; lỗi thì lượt mỗi phút gửi bù
function mailText(mailed) {
  return mailed > 0 ? `đang gửi ${mailed} mail, vài giây nữa tới hộp thư` : 'không có mail (kênh của bạn là "Chỉ chuông")';
}

function levelText(label, count, skipped) {
  return skipped ? `${label}: 0, ${skipText(skipped)}` : `${label}: ${count} thông báo`;
}

// Luồng thật không ra mail nên server bốc ngẫu nhiên vài học bổng gửi thử, kèm lý do để còn biết đường chỉnh
function sampledText({ sampled, mailed, skipped, filterSkipped }) {
  const code = skipped ?? filterSkipped;
  const reason = code ? skipText(code) : 'kênh của bạn là "Chỉ chuông"';
  return `Bốc ngẫu nhiên ${sampled} học bổng để gửi thử (lý do: ${reason}); ${mailText(mailed)}`;
}

function describeSunday({ repeated, candidates, filter, profile, mailed, cut, filterSkipped, profileSkipped }) {
  if (repeated) return { ok: true, text: `Gửi lại ${repeated} học bổng khớp bộ lọc đã báo trước đó; ${mailText(mailed)}` };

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

function describeDeadline({ repeated, created, mailed, simulatedDay, deadline, visibleInBell }) {
  if (repeated) return { ok: true, text: `Gửi lại nhắc hạn đã báo trước đó (hạn ${deadline}); ${mailText(mailed)}` };

  const bell = visibleInBell ? 'chuông đã hiện' : 'chuông chưa hiện vì hạn thật còn xa';
  return { ok: true, text: `Tua tới ${simulatedDay} (hạn ${deadline}): tạo ${created} nhắc hạn, ${bell}; ${mailText(mailed)}` };
}

function describeComeback({ created, mailed, repeated }) {
  if (repeated) return { ok: true, text: `Gửi lại ${repeated} học bổng đạt luật đã báo trước đó; ${mailText(mailed)}` };

  return { ok: true, text: `Gợi ý ${created} học bổng trên chuông; ${mailText(mailed)}` };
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
  if (result?.sampled) return { ok: true, text: sampledText(result) };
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
