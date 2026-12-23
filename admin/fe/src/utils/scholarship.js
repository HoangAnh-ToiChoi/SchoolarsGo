import { differenceInCalendarDays } from 'date-fns';

import { formatDate } from '~/utils/format';

// Cùng ngưỡng màu với web sinh viên (ScholarGo-ui/src/utils/scholarship.js)
const DEADLINE_URGENT_DAYS = 10;
const DEADLINE_SOON_DAYS = 30;

function getTone(daysLeft) {
  if (daysLeft <= DEADLINE_URGENT_DAYS) return 'urgent';
  return daysLeft <= DEADLINE_SOON_DAYS ? 'soon' : 'open';
}

/** Nhãn hạn nộp: short (chữ trên chip), badge (chữ đầy đủ khi rê chuột), tone (màu chấm). */
export function getDeadlineLabel(deadline, today = new Date()) {
  const daysLeft = deadline ? differenceInCalendarDays(new Date(deadline), today) : NaN;
  if (Number.isNaN(daysLeft)) return { tone: 'neutral', short: 'Chưa công bố', badge: 'Chưa công bố' };

  const date = formatDate(deadline);
  if (daysLeft < 0) return { tone: 'neutral', short: 'Đã hết hạn', badge: `${date} · Đã hết hạn` };
  if (daysLeft === 0) return { tone: 'urgent', short: 'Hết hạn hôm nay', badge: `${date} · Hết hạn hôm nay` };
  return { tone: getTone(daysLeft), short: `còn ${daysLeft} ngày`, badge: `${date} · còn ${daysLeft} ngày` };
}

// DB lưu tiếng Anh; hiển thị tiếng Việt, không có trong bảng thì giữ nguyên
export const COVERAGE_LABELS = {
  Full: 'Toàn phần', Partial: 'Bán phần', Tuition: 'Học phí', Stipend: 'Sinh hoạt phí', Accommodation: 'Chỗ ở',
  'Full Tuition': 'Miễn toàn bộ học phí', 'Full funding': 'Toàn phần', 'Partial funding': 'Bán phần',
};

export const COUNTRY_LABELS = {
  UK: 'Anh', 'United Kingdom': 'Anh', USA: 'Mỹ', 'United States': 'Mỹ', Germany: 'Đức', France: 'Pháp',
  Japan: 'Nhật Bản', 'South Korea': 'Hàn Quốc', Korea: 'Hàn Quốc', Australia: 'Úc', Canada: 'Canada',
  Netherlands: 'Hà Lan', Sweden: 'Thụy Điển', Singapore: 'Singapore', 'New Zealand': 'New Zealand',
  China: 'Trung Quốc', Taiwan: 'Đài Loan', Vietnam: 'Việt Nam',
};

export const labelOf = (labels, value) => (Object.hasOwn(labels, value ?? '') ? labels[value] : value);
