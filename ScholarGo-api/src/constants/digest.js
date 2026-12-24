// Email tóm tắt học bổng mới hằng tuần (weeklyDigest.service, digest.model, utils/digestMail.js)

// Lấy thông báo new_match trong 7 ngày gần nhất chưa đưa vào email
const DIGEST_WINDOW_DAYS = 7;
// Số email tối đa mỗi lượt (Gmail cá nhân giới hạn ~500 thư / ngày); người chưa gửi được để lượt sau
const DIGEST_MAX_EMAILS = 200;
// Số email gửi cùng lúc
const DIGEST_SEND_CONCURRENCY = 3;
// Số học bổng tối đa mỗi nhóm trong một email
const DIGEST_MAX_PER_GROUP = 10;

const DIGEST_SUBJECT = 'Học bổng mới tuần này trên ScholarsGo';
// Tên hai nhóm: mức 1 (bộ lọc theo dõi), mức 2 (AI chấm theo hồ sơ)
const DIGEST_GROUP_TITLES = Object.freeze({ FILTER: 'Khớp theo dõi của bạn', PROFILE: 'Hợp với hồ sơ của bạn' });

// Vì sao bản gửi thử (nút "Chạy ngay" ở trang admin) không đi: FE admin hiện câu tương ứng
const DIGEST_PREVIEW_SKIP = Object.freeze({ MAIL_OFF: 'mail_off', EMPTY: 'empty' });

export {
  DIGEST_PREVIEW_SKIP, DIGEST_WINDOW_DAYS, DIGEST_MAX_EMAILS, DIGEST_SEND_CONCURRENCY, DIGEST_MAX_PER_GROUP, DIGEST_SUBJECT, DIGEST_GROUP_TITLES,
};
