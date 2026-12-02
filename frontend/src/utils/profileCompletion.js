// "Hồ sơ hoàn thiện bao nhiêu %" ở mọi nơi (trang chủ, dashboard, trang hồ sơ): một luật duy nhất (R2).
// Tính 5 trường gợi ý học bổng chấm điểm theo + quốc tịch, năm sinh (xét điều kiện "Bạn có đủ điều kiện?").
// Ngưỡng chặn gợi ý (30%) là luật riêng của backend (recommend.service), không đọc % này
export const PROFILE_COMPLETION_FIELDS = [
  { key: 'gpa', label: 'GPA' },
  { key: 'english_level', label: 'trình độ tiếng Anh' },
  { key: 'target_country', label: 'quốc gia muốn đến' },
  { key: 'target_major', label: 'ngành học' },
  { key: 'target_degree', label: 'bậc học' },
  { key: 'nationality', label: 'quốc tịch' },
  { key: 'birth_year', label: 'năm sinh' },
];

// GPA 0 vẫn là đã điền; chuỗi chỉ có khoảng trắng là chưa điền
function isFilled(value) {
  if (value === null || value === undefined) return false;
  return String(value).trim() !== '';
}

/** % hồ sơ đã điền (làm tròn) và tên các mục còn thiếu theo thứ tự hiển thị. */
export function getProfileCompletion(profile) {
  const missing = PROFILE_COMPLETION_FIELDS.filter(({ key }) => !isFilled(profile?.[key]));
  const filledCount = PROFILE_COMPLETION_FIELDS.length - missing.length;
  const percent = Math.round((filledCount / PROFILE_COMPLETION_FIELDS.length) * 100);

  return { percent, missingLabels: missing.map(({ label }) => label) };
}
