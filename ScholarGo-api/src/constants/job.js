// Chạy job ngay từ trang admin (routes/jobs.routes.js). admin/be gửi khóa trong header này
const JOB_KEY_HEADER = 'x-job-key';

// Bản demo (services/demoJob.service.js): số học bổng đang mở lấy về để chọn ngẫu nhiên
const DEMO_CANDIDATE_LIMIT = 200;
// Học bổng mức 2 của bản demo được chọn ngẫu nhiên, không qua AI chấm: ghi rõ để không ai nhầm là kết quả AI
const DEMO_PROFILE_REASON = 'Chọn ngẫu nhiên để trình bày (lịch tự chạy hằng giờ mới dùng AI chấm hồ sơ)';
// Vì sao bản demo không gửi được: FE admin hiện câu tương ứng
const DEMO_SKIP = Object.freeze({ MAIL_OFF: 'mail_off', NO_DUE: 'no_due', NO_NEW: 'no_new' });
// Học bổng mức 1 của bản demo lấy từ đâu: khớp bộ lọc người bấm đang theo dõi, hay ngẫu nhiên (chưa theo dõi bộ lọc
// nào / không còn học bổng khớp mà chưa báo). FE admin và email nói rõ để không ai tưởng hệ thống lọc sai
const DEMO_SOURCE = Object.freeze({ FILTER: 'filter', NO_ALERT: 'no_alert', NO_MATCH: 'no_match' });

export { JOB_KEY_HEADER, DEMO_CANDIDATE_LIMIT, DEMO_PROFILE_REASON, DEMO_SKIP, DEMO_SOURCE };
