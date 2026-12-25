import { formatDate } from '~/utils/format';

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Ngày lịch 'yyyy-MM-dd' → "22/12/2026". Sai dạng hoặc ngày không có thật → null, nơi gọi ghi chữ thay cho ngày. */
export function formatDay(value) {
  if (typeof value !== 'string' || !CALENDAR_DAY.test(value)) return null;
  return formatDate(value) || null;
}
