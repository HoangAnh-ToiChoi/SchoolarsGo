export const RECOMMEND_TOP_N = 10;
export const RECOMMEND_SKELETON_COUNT = 4;
export const DEFAULT_RANK_SOURCE = 'rules';
export const RECOMMEND_STATUS_CARD_STATES = ['incomplete_profile', 'offline', 'error', 'empty'];

export const RECOMMEND_PROFILE_ERROR_CODES = ['PROFILE_REQUIRED', 'PROFILE_INCOMPLETE'];

export const PROFILE_GAP_LABELS = {
  gpa: 'GPA',
  english_level: 'tiếng Anh',
  target_country: 'quốc gia mục tiêu',
  target_major: 'ngành học',
  target_degree: 'bậc học',
  bio: 'mục tiêu cá nhân',
  target_intake: 'kỳ nhập học',
  document_count: 'tài liệu hồ sơ',
};

export const CONFIDENCE_LABELS = {
  high: 'Độ tin cậy cao',
  medium: 'Độ tin cậy trung bình',
  low: 'Độ tin cậy thấp',
};

export const RANK_SOURCE_LABEL = {
  ai: 'Xếp hạng bằng AI',
  rules: 'Gợi ý theo tiêu chí hồ sơ',
};

export const RANK_SOURCE_FALLBACK_NOTE =
  'Hệ thống đang xếp hạng theo tiêu chí hồ sơ (dịch vụ AI tạm thời không khả dụng hoặc chưa được bật).';
