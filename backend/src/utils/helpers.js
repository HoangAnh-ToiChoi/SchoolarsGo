import { CERTIFICATE } from '~/constants/eligibility.js';
import { toIelts } from '~/utils/eligibility.js';

/** Lấy điểm IELTS từ chuỗi như "IELTS 7.5" hoặc "TOEFL iBT 100" (quy đổi theo constants/eligibility.js). Không nhận ra → null. */
const extractIeltsScore = englishLevel => {
  if (!englishLevel) return null;

  const ieltsMatch = englishLevel.match(/IELTS\s*(\d+\.?\d*)/i);
  if (ieltsMatch) return toIelts(CERTIFICATE.IELTS, ieltsMatch[1]);

  const toeflMatch = englishLevel.match(/TOEFL\s*i?BT?\s*(\d+)/i);
  if (toeflMatch) return toIelts(CERTIFICATE.TOEFL, toeflMatch[1]);

  return null;
};

const formatCurrency = (amount, currency = 'USD') => {
  if (!amount) return '';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatDeadline = deadline => {
  if (!deadline) return '';

  const date = new Date(deadline);
  const now = new Date();
  const diffDays = Math.ceil((date - now) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return `Hết hạn ${Math.abs(diffDays)} ngày trước`;
  if (diffDays === 0) return 'Hết hạn hôm nay';
  if (diffDays === 1) return 'Còn 1 ngày';
  if (diffDays <= 7) return `Còn ${diffDays} ngày`;
  if (diffDays <= 30) return `Còn ${Math.ceil(diffDays / 7)} tuần`;
  return `Còn ${Math.ceil(diffDays / 30)} tháng`;
};

const isUuid = str => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

export { extractIeltsScore, formatCurrency, formatDeadline, isUuid };