// Email tóm tắt học bổng mới hằng tuần (weeklyDigest.service, digest.model, utils/digestMail.js)

// Lấy thông báo new_match trong 7 ngày gần nhất chưa đưa vào email
const DIGEST_WINDOW_DAYS = 7;
// Số email tối đa mỗi lượt (Gmail cá nhân giới hạn ~500 thư / ngày); người chưa gửi được để lượt sau
const DIGEST_MAX_EMAILS = 200;
// Số học bổng tối đa mỗi nhóm trong một email
const DIGEST_MAX_PER_GROUP = 10;

const DIGEST_SUBJECT = 'Học bổng mới tuần này trên ScholarsGo';
// Tên ba nhóm theo mức: 1 bộ lọc theo dõi, 2 hồ sơ (luật + AI), 3 thói quen xem
const DIGEST_GROUP_TITLES = Object.freeze({ FILTER: 'Khớp theo dõi của bạn', PROFILE: 'Hợp với hồ sơ của bạn', INTEREST: 'Có thể bạn quan tâm' });

export {
  DIGEST_WINDOW_DAYS, DIGEST_MAX_EMAILS, DIGEST_MAX_PER_GROUP, DIGEST_SUBJECT, DIGEST_GROUP_TITLES,
};
