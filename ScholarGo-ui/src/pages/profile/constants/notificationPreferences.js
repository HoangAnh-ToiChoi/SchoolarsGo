// Khớp ScholarGo-api/src/constants/notificationMatching.js: PROFILE_MATCH_WEEKLY_LIMIT, COMEBACK_AFTER_DAYS,
// COMEBACK_SECOND_AFTER_DAYS, COMEBACK_MAX_SCHOLARSHIPS, NOTIFY_WEEKLY_BUDGET
export const PROFILE_MATCH_WEEKLY_LIMIT = 5;
export const COMEBACK_AFTER_DAYS = 3;
export const COMEBACK_SECOND_AFTER_DAYS = 14;
export const COMEBACK_MAX_SCHOLARSHIPS = 3;
export const NOTIFY_WEEKLY_BUDGET = 10;

// Kênh nhận một loại thông báo (NOTIFICATION_CHANNEL của ScholarGo-api)
export const NOTIFICATION_CHANNEL_OPTIONS = [
  { value: 'instant', label: 'Mail + chuông' },
  { value: 'bell', label: 'Chỉ chuông' },
  { value: 'off', label: 'Tắt' },
];

// 4 loại thông báo, mỗi loại chọn một kênh (GET / PUT /notifications/preferences)
export const NOTIFICATION_KIND_ITEMS = [
  { key: 'deadline', label: 'Nhắc hạn nộp', description: 'Học bổng đã lưu và đơn đang nháp còn 7 ngày và 1 ngày tới hạn.' },
  { key: 'filter', label: 'Học bổng mới khớp bộ lọc', description: 'Mỗi sáng Chủ nhật: học bổng mới trong tuần khớp bộ lọc bạn đang theo dõi bên dưới.' },
  {
    key: 'profile',
    label: 'Học bổng mới hợp hồ sơ',
    description: `Mỗi sáng Chủ nhật: AI chọn học bổng mới hợp hồ sơ của bạn, tối đa ${PROFILE_MATCH_WEEKLY_LIMIT} mỗi tuần. Cần cho phép AI phân tích hồ sơ.`,
    needsAi: true,
  },
  {
    key: 'interest',
    label: 'Có thể bạn quan tâm',
    description: `Khi bạn vắng ${COMEBACK_AFTER_DAYS} ngày và ${COMEBACK_SECOND_AFTER_DAYS} ngày: gợi ý tối đa ${COMEBACK_MAX_SCHOLARSHIPS} học bổng theo những gì bạn hay xem, lưu, tìm. Nhiều nhất một lần mỗi tuần. Bấm "Không quan tâm" ở chuông để gợi ý đúng hơn.`,
  },
];

// Quyền AI vẫn là công tắc của hồ sơ (PUT /profile), giá trị mặc định khớp migration 025
export const AI_CONSENT_ITEM = {
  key: 'ai_consent',
  label: 'Cho phép AI phân tích hồ sơ',
  description:
    'Gửi thông tin học thuật (GPA, chứng chỉ, ngành, bậc học, kinh nghiệm — không gửi tên, email hay SĐT) cho dịch vụ AI để xếp hạng gợi ý và báo học bổng hợp hồ sơ.',
  defaultValue: false,
  onToast: 'Đã bật phân tích hồ sơ bằng AI',
  offToast: 'Đã tắt phân tích hồ sơ bằng AI',
};
