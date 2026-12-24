import { MATCH_LEVEL } from '~/constants/notificationMatching.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { daysBetween } from '~/utils/deadline.js';

// Câu "vì sao bạn nhận thông báo này" trong mail (docs/notifications/overview.md)

const NUMBER_FILTER_PREFIX = { min_gpa: 'GPA ≥ ', min_ielts: 'IELTS ≥ ', amount_min: 'Giá trị ≥ ' };
// Mức 2 có thể có nhiều lý do: mail chỉ ghi vài cái đầu cho gọn
const PROFILE_REASON_MAX = 2;

/** Bộ lọc → "Japan · Master · IELTS ≥ 6.5" (giá trị gốc người dùng đã chọn). */
function describeFilters(filters) {
  const used = Object.entries(filters ?? {}).filter(([, value]) => value !== null && value !== '' && value !== 0);
  return used.map(([key, value]) => `${NUMBER_FILTER_PREFIX[key] ?? ''}${value}`).join(' · ');
}

// Số ngày còn lại thật, không phải mốc: lưu lúc còn 5 ngày vẫn thuộc mốc 7 nhưng mail phải ghi 5
function deadlineReason(row, today) {
  const days = daysBetween(today, row.deadline_day);
  const left = days === 0 ? 'Hôm nay là hạn cuối' : `Còn ${days} ngày tới hạn`;
  const source = row.application_id ? 'đơn đang nháp' : 'bạn đã lưu';
  return `${left} · ${source}`;
}

function newMatchReason(row) {
  const reasons = row.match_reasons ?? [];
  if (row.match_level === MATCH_LEVEL.PROFILE) return reasons.slice(0, PROFILE_REASON_MAX).join(' · ') || 'Hợp hồ sơ của bạn';
  // Mức 3 đã có tiêu đề nhóm "Có thể bạn quan tâm", không lặp lý do dưới từng học bổng
  if (row.match_level === MATCH_LEVEL.INTEREST) return null;
  return describeFilters(row.alert_filters);
}

/** Một dòng thông báo → câu lý do ngắn, null nếu không cần ghi. today: 'YYYY-MM-DD' giờ VN. */
function describeReason(row, today) {
  return row.type === NOTIFICATION_TYPE.DEADLINE ? deadlineReason(row, today) : newMatchReason(row);
}

export { describeFilters, describeReason };
