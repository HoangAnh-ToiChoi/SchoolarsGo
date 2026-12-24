// Kênh của từng loại thông báo (bảng notification_preferences, migration 033; docs/notifications/spec.md)

// instant: chuông + mail ngay · digest: chuông + gom vào mail thứ Hai · bell: chỉ chuông · off: không tạo thông báo
const NOTIFICATION_CHANNEL = Object.freeze({ INSTANT: 'instant', DIGEST: 'digest', BELL: 'bell', OFF: 'off' });
const NOTIFICATION_CHANNELS = Object.freeze(Object.values(NOTIFICATION_CHANNEL));

// Bốn loại thông báo, cũng là tên cột trong notification_preferences
const NOTIFICATION_KIND = Object.freeze({ DEADLINE: 'deadline', FILTER: 'filter', PROFILE: 'profile', INTEREST: 'interest' });
const NOTIFICATION_KINDS = Object.freeze(Object.values(NOTIFICATION_KIND));

// Người chưa có dòng trong bảng dùng mặc định này (trùng DEFAULT của bảng). Hợp hồ sơ tắt sẵn: cần tự bật + đồng ý AI
const DEFAULT_PREFERENCES = Object.freeze({
  deadline: NOTIFICATION_CHANNEL.INSTANT,
  filter: NOTIFICATION_CHANNEL.DIGEST,
  profile: NOTIFICATION_CHANNEL.OFF,
  interest: NOTIFICATION_CHANNEL.DIGEST,
});

const PREFERENCE_COLUMNS = 'user_id, deadline, filter, profile, interest';

export { NOTIFICATION_CHANNEL, NOTIFICATION_CHANNELS, NOTIFICATION_KIND, NOTIFICATION_KINDS, DEFAULT_PREFERENCES, PREFERENCE_COLUMNS };
