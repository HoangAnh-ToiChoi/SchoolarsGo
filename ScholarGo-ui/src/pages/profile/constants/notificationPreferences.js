// Khớp PROFILE_MATCH_WEEKLY_LIMIT ở ScholarGo-api/src/constants/profileMatch.js
export const PROFILE_MATCH_WEEKLY_LIMIT = 5;

// Danh sách công tắc thông báo & quyền AI ở trang Hồ sơ (OCP). Giá trị mặc định khớp migration 023 & 025.
export const NOTIFICATION_PREFERENCE_ITEMS = [
  {
    key: 'match_alerts',
    label: 'Gợi ý học bổng mới theo hồ sơ',
    description: `Tự động báo vào chuông khi có học bổng mới đủ điều kiện và phù hợp hồ sơ của bạn (tối đa ${PROFILE_MATCH_WEEKLY_LIMIT} thông báo/tuần).`,
    defaultValue: false,
    onToast: 'Đã bật gợi ý học bổng mới theo hồ sơ',
    offToast: 'Đã tắt gợi ý học bổng mới theo hồ sơ',
  },
  {
    key: 'ai_consent',
    label: 'Cho phép AI phân tích hồ sơ',
    description:
      'Gửi thông tin học thuật (GPA, chứng chỉ, ngành, bậc học, kinh nghiệm — không gửi tên, email hay SĐT) cho dịch vụ AI để xếp hạng gợi ý và chạy thông báo theo hồ sơ.',
    defaultValue: false,
    onToast: 'Đã bật phân tích hồ sơ bằng AI',
    offToast: 'Đã tắt phân tích hồ sơ bằng AI',
  },
  {
    key: 'email_digest',
    label: 'Email tóm tắt học bổng hằng tuần',
    description: 'Nhận một email lúc 8:00 sáng thứ Hai tổng hợp học bổng mới khớp theo dõi và phù hợp hồ sơ.',
    defaultValue: true,
    onToast: 'Đã bật email tóm tắt hằng tuần',
    offToast: 'Đã tắt email tóm tắt hằng tuần',
  },
];
