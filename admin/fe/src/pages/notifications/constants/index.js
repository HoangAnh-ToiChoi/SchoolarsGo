export const NOTIFICATION_COLUMNS = [{ label: 'Người nhận' }, { label: 'Loại' }, { label: 'Học bổng' }, { label: 'Gửi lúc' }, { label: 'Phản hồi' }];

export const TYPE_LABELS = { deadline: 'Nhắc hạn nộp', new_match: 'Học bổng mới' };
// Mức của "học bổng mới" (ScholarGo-api: MATCH_LEVEL ở constants/notificationMatching.js)
export const LEVEL_LABELS = { 1: 'Khớp bộ lọc', 2: 'Hợp hồ sơ', 3: 'Mời quay lại' };

const typeOptions = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));
export const NOTIFICATION_SELECTS = [{ key: 'type', label: 'Mọi loại', options: typeOptions }];

// Nhật ký gửi mail (bảng email_outbox)
export const OUTBOX_COLUMNS = [{ label: 'Gửi tới' }, { label: 'Tiêu đề' }, { label: 'Trạng thái' }, { label: 'Số lần thử' }, { label: 'Tạo lúc' }];
export const OUTBOX_STATUS_LABELS = { pending: 'Chờ gửi', sending: 'Đang gửi', sent: 'Đã gửi', failed: 'Lỗi, đã bỏ' };
export const OUTBOX_STATUS_BADGE = { pending: 'soon', sending: 'soon', sent: 'open', failed: 'urgent' };
const outboxOptions = Object.entries(OUTBOX_STATUS_LABELS).map(([value, label]) => ({ value, label }));
export const OUTBOX_SELECTS = [{ key: 'status', label: 'Mọi trạng thái', options: outboxOptions }];

// Bảng hiệu quả: tên dòng theo key từ admin/be (services/notification.service.js)
export const STATS_LABELS = { deadline: 'Nhắc hạn', filter: 'Mức 1 · Khớp bộ lọc', profile: 'Mức 2 · Hợp hồ sơ', interest: 'Mức 3 · Mời quay lại' };

// Mô phỏng ba luồng thật: chạy code thật cho riêng admin đang bấm, chỉ đổi "thời điểm" hoặc coi học bổng đang mở là "vừa thêm"
export const RUN_JOBS = [
  {
    job: 'simulateSunday',
    label: 'Báo học bổng mới',
    schedule: 'Lịch thật: 8:00 sáng Chủ nhật',
    hint: 'Coi học bổng đang mở bạn chưa được báo là mới thêm trong tuần, xét mức 1 (khớp bộ lọc) và mức 2 (hợp hồ sơ), gộp một mail',
  },
  {
    job: 'simulateDeadline',
    label: 'Nhắc hạn nộp',
    schedule: 'Lịch thật: kiểm tra 2:00, gửi mail 8:00 sáng mỗi ngày',
    hint: 'Lấy học bổng đã lưu / đơn nháp có hạn gần nhất chưa nhắc, tua tới 1 ngày trước hạn rồi chạy nhắc hạn',
  },
  {
    job: 'simulateComeback',
    label: 'Nghỉ 3 ngày, mời quay lại',
    schedule: 'Lịch thật: 8:00 sáng mỗi ngày',
    hint: 'Coi như bạn vừa nghỉ 3 ngày: chọn tối đa 3 học bổng khớp từ 3 tiêu chí thói quen và 2 tiêu chí hồ sơ (mức 3). Không có cái nào đạt thì không gửi',
  },
];
export const RUN_ALL_JOB = 'all';
export const FLUSH_OUTBOX_JOB = 'flushOutbox';
export const JOB_SHORT_LABELS = { simulateSunday: 'Chủ nhật', simulateDeadline: 'Nhắc hạn', simulateComeback: 'Mời quay lại' };

// Câu báo kết quả nhiều dòng (mỗi mô phỏng một dòng): khung bo vừa, giữ xuống dòng, hiện lâu hơn để kịp đọc
export const RESULT_TOAST = { duration: 12000, className: '!max-w-lg !whitespace-pre-line !rounded-tile !bg-heading !px-5 !text-ui !font-medium !text-white' };

// Vì sao mô phỏng không ra gì (mã từ ScholarGo-api: SIMULATION_SKIP, OUTBOX_SKIP)
export const SKIP_TEXT = {
  channel_off: 'bạn đang tắt loại thông báo này ở web sinh viên',
  no_alert: 'bạn chưa bật bộ lọc theo dõi nào',
  no_consent: 'bạn chưa cho phép AI phân tích hồ sơ',
  ai_off: 'server chưa cấu hình dịch vụ AI',
  ai_error: 'dịch vụ AI không trả lời, thử lại sau',
  budget: 'đã đủ số thông báo tối đa của tuần này',
  no_match: 'không có học bổng nào đủ hợp để báo',
  no_new: 'đã báo bạn hết học bổng đang mở',
  no_saved: 'bạn chưa lưu học bổng nào còn hạn (lưu 1 học bổng ở web sinh viên rồi bấm lại)',
  already: 'mốc này đã nhắc bạn rồi',
  few_points: 'bạn xem, lưu, tìm chưa đủ nhiều để đoán (cần từ 10 điểm hành vi)',
  failed: 'bước này bị lỗi hoặc quá lâu không xong, thử bấm lại',
  mail_off: 'server chưa cấu hình gửi mail (BREVO_API_KEY / BREVO_SENDER_EMAIL)',
};
