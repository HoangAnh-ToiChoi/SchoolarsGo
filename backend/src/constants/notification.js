// Tên kênh Supabase Realtime của chuông (migration 010 dựng cùng tiền tố trong trigger)
const NOTIFICATION_TOPIC_PREFIX = 'user:';

const NOTIFICATION_TYPE = Object.freeze({ DEADLINE: 'deadline', NEW_MATCH: 'new_match' });
// Học bổng mới lấy riêng để không đẩy nhắc hạn ra khỏi chuông
const NEW_MATCH_LIMIT = 50; // đủ một tuần: 5 theo dõi × 10 học bổng
// Học bổng mới ẩn khỏi chuông sau số ngày này
const NEW_MATCH_VISIBLE_DAYS = 30;

// Khóa chống trùng (migration 020): nhắc hạn tính theo từng ngày hạn nộp, hạn dời / gia hạn thì nhắc lại từ đầu.
// new_match không có hạn (deadline_day NULL), ràng buộc NULLS NOT DISTINCT nên vẫn chặn trùng
const NOTIFICATION_UNIQUE_KEY = 'user_id,type,scholarship_id,milestone,deadline_day';
// Job ghi cho mọi người: chia nhỏ để mỗi request upsert không quá lớn
const NOTIFICATION_INSERT_CHUNK = 500;

export {
  NOTIFICATION_TOPIC_PREFIX,
  NOTIFICATION_TYPE,
  NEW_MATCH_LIMIT,
  NEW_MATCH_VISIBLE_DAYS,
  NOTIFICATION_UNIQUE_KEY,
  NOTIFICATION_INSERT_CHUNK,
};
