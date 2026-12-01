// Tên kênh Supabase Realtime của chuông (migration 010 dựng cùng tiền tố trong trigger)
const NOTIFICATION_TOPIC_PREFIX = 'user:';

const NOTIFICATION_TYPE = Object.freeze({ DEADLINE: 'deadline', NEW_MATCH: 'new_match' });
// Học bổng mới lấy riêng để không đẩy nhắc hạn ra khỏi chuông
const NEW_MATCH_LIMIT = 50; // đủ một tuần: 5 theo dõi × 10 học bổng
// Học bổng mới ẩn khỏi chuông sau số ngày này
const NEW_MATCH_VISIBLE_DAYS = 30;

export { NOTIFICATION_TOPIC_PREFIX, NOTIFICATION_TYPE, NEW_MATCH_LIMIT, NEW_MATCH_VISIBLE_DAYS };
