import { AppError, notification as notificationErrors } from '~/constants/errors.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import notificationModel from '~/models/notification.model.js';

// Chỉ gợi ý do hệ thống tự đoán (hồ sơ, thói quen) mới có nút "Không quan tâm"; bộ lọc thì người dùng tự bỏ theo dõi
const DISMISSIBLE_LEVELS = Object.freeze([MATCH_LEVEL.PROFILE, MATCH_LEVEL.INTEREST]);

/**
 * Phản hồi của người dùng với một thông báo: bấm mở (đo hiệu quả từng mức) và "Không quan tâm" (ẩn khỏi chuông,
 * thành điểm âm cho bộ chấm điểm thói quen). Mọi thao tác lọc theo user_id: không phải của mình → 404.
 */
class NotificationFeedbackService {
  async open(userId, notificationId, now = new Date()) {
    const opened = await notificationModel.markOpened(userId, notificationId, now.toISOString());
    if (!opened) throw new AppError(notificationErrors.NOT_FOUND);
    return { id: notificationId };
  }

  async dismiss(userId, notificationId, now = new Date()) {
    const row = await notificationModel.findLevel(userId, notificationId);
    if (!row) throw new AppError(notificationErrors.NOT_FOUND);
    if (!DISMISSIBLE_LEVELS.includes(row.match_level)) throw new AppError(notificationErrors.NOT_DISMISSIBLE);

    await notificationModel.dismiss(userId, notificationId, now.toISOString());
    return { id: notificationId };
  }
}

export default new NotificationFeedbackService();
