import { format, isValid, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';

// 'yyyy-MM-dd' là ngày lịch, không phải thời điểm: new Date() hiểu là 0h UTC nên máy ở châu Mỹ hiện lùi một ngày
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const toDate = (date) => (DATE_ONLY.test(date) ? parseISO(date) : new Date(date));

// Format date theo locale tiếng Việt
export const formatDate = (date, pattern = 'dd/MM/yyyy') => {
  if (!date) return '';
  const parsed = toDate(date);
  // Ngày không có thật (30/02) trong dữ liệu cũ: để trống, không làm hỏng cả trang
  return isValid(parsed) ? format(parsed, pattern, { locale: vi }) : '';
};

// Format currency
export const formatCurrency = (amount, currency = 'USD') => {
  if (!amount && amount !== 0) return '';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};
