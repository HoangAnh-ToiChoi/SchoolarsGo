/** Quy đổi điểm khớp 0..1 thành phần trăm nguyên và tông màu semantic. */
export function formatMatchPercent(score) {
  const numeric = Number(score);
  if (!Number.isFinite(numeric)) return { percent: 0, tone: 'neutral' };

  const clamped = Math.min(1, Math.max(0, numeric));
  const percent = Math.round(clamped * 100);

  if (percent >= 70) return { percent, tone: 'open' };
  if (percent >= 40) return { percent, tone: 'soon' };
  return { percent, tone: 'neutral' };
}

/** Đổi danh sách mã trường hồ sơ thiếu sang nhãn tiếng Việt để gợi ý người dùng bổ sung. */
export function formatGapList(gaps, labels) {
  if (!Array.isArray(gaps) || gaps.length === 0) return '';
  return gaps.map((gap) => labels[gap] || gap).join(', ');
}
