export const NOTIFICATION_COLUMNS = [{ label: 'Người nhận' }, { label: 'Loại' }, { label: 'Học bổng' }, { label: 'Gửi lúc' }, { label: 'Đã đọc' }];

export const TYPE_LABELS = { deadline: 'Nhắc hạn nộp', new_match: 'Học bổng phù hợp' };

const typeOptions = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));
export const NOTIFICATION_SELECTS = [{ key: 'type', label: 'Mọi loại', options: typeOptions }];

// Nút "Chạy ngay": bản demo cho riêng admin đang bấm, lấy ngẫu nhiên học bổng thật nên lần nào bấm cũng có kết quả
export const RUN_JOBS = [
  { job: 'deadlineReminders', label: 'Nhắc hạn', schedule: 'Lịch thật: 7:00 mỗi ngày', hint: 'Lưu giúp 1 học bổng còn ≤ 14 ngày, chuông nhắc và gửi mail' },
  { job: 'scholarshipAlerts', label: 'Báo học bổng mới', schedule: 'Lịch thật: phút 40 mỗi giờ', hint: 'Mức 1 theo bộ lọc bạn theo dõi ở web sinh viên (chưa có thì ngẫu nhiên) + 1 mức 2, gửi mail' },
  { job: 'digestPreview', label: 'Gửi thử email tóm tắt', schedule: 'Lịch thật: 8:00 thứ Hai', hint: 'Gom học bổng mới 7 ngày qua thành 1 mail' },
];
export const RUN_ALL_JOB = 'all';
export const JOB_SHORT_LABELS = { deadlineReminders: 'nhắc hạn', scholarshipAlerts: 'học bổng mới', digestPreview: 'tóm tắt tuần' };

// Học bổng mức 1 lấy từ đâu (mã từ ScholarGo-api: DEMO_SOURCE ở constants/job.js)
export const SOURCE_TEXT = {
  filter: '(khớp bộ lọc bạn theo dõi)',
  no_alert: '(ngẫu nhiên vì bạn chưa theo dõi bộ lọc nào)',
  no_match: '(ngẫu nhiên vì không còn học bổng mới khớp bộ lọc)',
};

// Vì sao không gửi được mail (mã từ ScholarGo-api: constants/job.js, constants/digest.js)
export const SKIP_TEXT = {
  mail_off: 'server chưa cấu hình gửi mail (BREVO_API_KEY / BREVO_SENDER_EMAIL)',
  no_due: 'không có học bổng nào còn ≤ 14 ngày để nhắc',
  no_new: 'đã báo hết học bổng đang mở, không còn học bổng mới',
  empty: 'chưa có học bổng mới nào trong 7 ngày qua để gom',
};
