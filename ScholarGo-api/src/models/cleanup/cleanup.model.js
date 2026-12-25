import * as database from '~/configs/database.config.js';
import { OUTBOX_STATUS } from '~/constants/notificationMail.js';

/** Các câu xóa dữ liệu cũ của mọi người dùng (chỉ job gọi). Mỗi hàm trả số dòng đã xóa. */
class CleanupModel {
  /** Mail đã gửi / đã bỏ hẳn tạo trước `before`. Mail còn chờ gửi giữ nguyên dù cũ. */
  async deleteFinishedMails(before) {
    const result = await database.query(
      'DELETE FROM email_outbox WHERE status = ANY($1) AND created_at < $2',
      [[OUTBOX_STATUS.SENT, OUTBOX_STATUS.FAILED], before]
    );
    return result.rowCount;
  }

  /**
   * Thông báo tạo trước `before` của học bổng đã đóng. Học bổng còn mở thì giữ: dòng thông báo là dấu
   * "đã báo người này", xóa đi là họ bị báo lại.
   */
  async deleteClosedNotifications(before) {
    const result = await database.query(
      `DELETE FROM notifications n
       USING scholarships s
       WHERE s.id = n.scholarship_id AND s.is_active = false AND n.created_at < $1`,
      [before]
    );
    return result.rowCount;
  }

  /**
   * Tài khoản đăng ký rồi bỏ dở: chưa xác minh email, chưa từng đăng nhập, link xác minh hết hạn trước `before`.
   * Giữ tài khoản bị admin khóa (is_active = false): xóa đi là đăng ký lại được bằng email đó.
   */
  async deleteAbandonedUsers(before) {
    const result = await database.query(
      `DELETE FROM users
       WHERE email_verified_at IS NULL AND last_login_at IS NULL AND google_sub IS NULL
         AND role = 'user' AND is_active
         AND COALESCE(verify_token_expires, created_at AT TIME ZONE 'UTC') < $1`,
      [before]
    );
    return result.rowCount;
  }
}

export default new CleanupModel();
