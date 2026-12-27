import {
  GPA4_SCALE, GPA4_DECIMALS, CERTIFICATE, CERTIFICATE_NAMES, CERTIFICATE_SCORE_MAX, CERTIFICATE_OTHER_SCORE_MAX,
  IELTS_MAX_SCORE, TOEFL_BAND_SCALE_MAX, IELTS_EQUIVALENTS,
} from '~/constants/eligibility.js';

// Quy đổi điểm dùng chung: xét điều kiện (eligibility.service), hồ sơ (profile.service), CV (cvExtract.service),
// chữ english_level (utils/helpers.js) và dựng request /v1/rank. Kiểm thang điểm chứng chỉ: profile / cvDraft validation.
// Bảng số ở constants/eligibility.js.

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

/** "IELTS Academic", "TOEFL iBT", "TOEIC L&R" → khóa của CERTIFICATE; tên khác (CEFR, TOEIC Speaking, TOEFL ITP…) → null. */
function certificateKey(type) {
  const lowered = String(type ?? '').toLowerCase();
  const letters = lowered.replace(/[^a-z]/g, '');

  // hasOwn: tên như "constructor" không được lấy nhầm thuộc tính kế thừa của object
  return Object.hasOwn(CERTIFICATE_NAMES, letters) ? CERTIFICATE_NAMES[letters] : null;
}

/** Điểm chứng chỉ → IELTS tương đương. Loại không quy đổi được, thiếu điểm hoặc điểm ngoài thang → null. */
function toIelts(type, score) {
  const key = certificateKey(type);
  const value = toNumberOrNull(score);

  if (key === null || value === null || value < 0) return null;
  if (key === CERTIFICATE.IELTS) return value <= IELTS_MAX_SCORE ? value : null;
  if (key === CERTIFICATE.TOEFL && value <= TOEFL_BAND_SCALE_MAX) return null;

  const table = IELTS_EQUIVALENTS[key];
  if (!table || value > table.max) return null; // GMAT, GRE, SAT không đo tiếng Anh

  const band = table.bands.find(([minScore]) => value >= minScore);
  return band ? band[1] : null;
}

/** Chứng chỉ có điểm nằm trong thang của loại đó (CERTIFICATE_SCORE_MAX, loại khác 120). IELTS bắt buộc có điểm. */
function hasValidCertificateScore({ type, score }) {
  const key = certificateKey(type);
  if (score === undefined) return key !== CERTIFICATE.IELTS;

  const maxScore = key === null ? CERTIFICATE_OTHER_SCORE_MAX : CERTIFICATE_SCORE_MAX[key];
  return score <= maxScore;
}

export { toGpa4, toIelts, certificateKey, hasValidCertificateScore };
