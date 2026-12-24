import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';

// Câu "vì sao bạn nhận thông báo này" dùng chung cho mail ngay và mail tóm tắt (docs/notifications/overview.md)

const NUMBER_FILTER_PREFIX = { min_gpa: 'GPA ≥ ', min_ielts: 'IELTS ≥ ', amount_min: 'Giá trị ≥ ' };
// Mức 2 có thể có nhiều lý do: mail chỉ ghi vài cái đầu cho gọn
const PROFILE_REASON_MAX = 2;

/** Bộ lọc → "Japan · Master · IELTS ≥ 6.5" (giá trị gốc người dùng đã chọn). */
function describeFilters(filters) {
  const used = Object.entries(filters ?? {}).filter(([, value]) => value !== null && value !== '' && value !== 0);
  return used.map(([key, value]) => `${NUMBER_FILTER_PREFIX[key] ?? ''}${value}`).join(' · ');
}

function deadlineReason(row) {
  const source = row.application_id ? 'đơn đang nháp' : 'bạn đã lưu';
  return `Còn ${row.milestone} ngày tới hạn · ${source}`;
}

function newMatchReason(row) {
  const reasons = row.match_reasons ?? [];
  if (row.match_level === MATCH_LEVEL.PROFILE) return `Hợp hồ sơ: ${reasons.slice(0, PROFILE_REASON_MAX).join(' · ')}`;
  if (row.match_level === MATCH_LEVEL.INTEREST) return `Có thể bạn quan tâm: ${reasons[0] ?? 'giống học bổng bạn hay xem'}`;
  return `Khớp bộ lọc bạn theo dõi: ${describeFilters(row.alert_filters)}`;
}

/** Một dòng thông báo (đọc từ bảng notifications) → câu lý do ngắn. */
function describeReason(row) {
  return row.type === NOTIFICATION_TYPE.DEADLINE ? deadlineReason(row) : newMatchReason(row);
}

export { describeFilters, describeReason };
