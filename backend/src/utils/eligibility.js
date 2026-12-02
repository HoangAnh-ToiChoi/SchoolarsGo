import { GPA4_SCALE, GPA4_DECIMALS, CERTIFICATE, IELTS_MAX_SCORE, IELTS_EQUIVALENTS } from '~/constants/eligibility.js';

// Quy đổi điểm dùng chung: xét điều kiện (eligibility.service), hồ sơ (profile.service), CV (cvExtract.service),
// chữ english_level (utils/helpers.js) và dựng request /v1/rank. Bảng số ở constants/eligibility.js.

// Rỗng (null, undefined, '') hoặc không phải số → null. pg trả numeric thành chuỗi nên nhận cả chuỗi số
function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** GPA theo thang `scale` (mặc định 4) → thang 4, làm tròn 2 chữ số. Thiếu, âm, lớn hơn thang hoặc thang sai → null. */
function toGpa4(value, scale = GPA4_SCALE) {
  const gpa = toNumberOrNull(value);
  const maxScore = toNumberOrNull(scale);

  if (gpa === null || maxScore === null || maxScore <= 0) return null;
  if (gpa < 0 || gpa > maxScore) return null;

  const converted = (gpa / maxScore) * GPA4_SCALE;
  return Number(converted.toFixed(GPA4_DECIMALS));
}

// "IELTS Academic", "TOEFL iBT", "toeic" → khóa của CERTIFICATE; loại khác (CEFR, PTE…) → null
function certificateKey(type) {
  const lowered = String(type ?? '').toLowerCase();
  const letters = lowered.replace(/[^a-z]/g, '');
  return Object.values(CERTIFICATE).find(key => letters.startsWith(key)) ?? null;
}

/** Điểm chứng chỉ → IELTS tương đương. Loại không quy đổi được, thiếu điểm hoặc điểm ngoài thang → null. */
function toIelts(type, score) {
  const key = certificateKey(type);
  const value = toNumberOrNull(score);

  if (key === null || value === null || value < 0) return null;
  if (key === CERTIFICATE.IELTS) return value <= IELTS_MAX_SCORE ? value : null;

  const table = IELTS_EQUIVALENTS[key];
  if (value > table.max) return null;

  const band = table.bands.find(([minScore]) => value >= minScore);
  return band ? band[1] : null;
}

export { toGpa4, toIelts };
