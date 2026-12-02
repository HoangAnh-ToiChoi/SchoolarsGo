// Khối "Bạn có đủ điều kiện?" (R3). Khóa trùng giá trị API GET /scholarships/:id/eligibility
export const ELIGIBILITY_CRITERION_LABELS = {
  degree: 'Bậc học',
  gpa: 'GPA',
  ielts: 'IELTS',
  nationality: 'Quốc tịch',
  maxAge: 'Tuổi',
};

// tone là khóa của TONE_CLASS (utils/palette.js): open / urgent / neutral (chữ fg-muted)
export const ELIGIBILITY_STATUS = {
  pass: { label: 'Đạt', tone: 'open' },
  fail: { label: 'Thiếu', tone: 'urgent' },
  unknown: { label: 'Chưa rõ', tone: 'neutral' },
};

export const ELIGIBILITY_OVERALL = {
  eligible: 'Hồ sơ của bạn đạt các điều kiện cơ bản của học bổng này.',
  ineligible: 'Hồ sơ của bạn chưa đạt một số điều kiện bên dưới.',
  unknown: 'Chưa đủ thông tin để kết luận, xem từng mục bên dưới.',
};

export const ELIGIBILITY_DETAIL = {
  noRequirement: 'Học bổng không ghi yêu cầu',
  noProfileValue: 'Hồ sơ chưa có thông tin này',
};

// Số dòng khung chờ = số tiêu chí API trả về
export const ELIGIBILITY_SKELETON_ROWS = 5;
