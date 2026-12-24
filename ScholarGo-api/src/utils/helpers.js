import { CERTIFICATE } from '~/constants/eligibility.js';
import { toIelts } from '~/utils/eligibility/eligibility.js';

/** Lấy điểm IELTS từ chuỗi như "IELTS 7.5" hoặc "TOEFL iBT 100" (quy đổi theo constants/eligibility.js). Không nhận ra → null. */
const extractIeltsScore = englishLevel => {
  if (!englishLevel) return null;

  const ieltsMatch = englishLevel.match(/IELTS\s*(\d+\.?\d*)/i);
  if (ieltsMatch) return toIelts(CERTIFICATE.IELTS, ieltsMatch[1]);

  const toeflMatch = englishLevel.match(/TOEFL\s*i?BT?\s*(\d+)/i);
  if (toeflMatch) return toIelts(CERTIFICATE.TOEFL, toeflMatch[1]);

  return null;
};

export { extractIeltsScore };
