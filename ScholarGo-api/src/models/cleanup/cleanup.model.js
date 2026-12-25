import * as database from '~/configs/database.config.js';
import { OUTBOX_STATUS } from '~/constants/notificationMail.js';

/** Các câu dọn dữ liệu cũ của mọi người dùng (chỉ job gọi). Mỗi hàm trả số dòng đã xóa hoặc đã tắt. */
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
   * Vô hiệu hóa (không xóa) tài khoản đăng ký rồi bỏ dở: chưa xác minh email, chưa từng đăng nhập, link xác minh hết hạn
   * trước `before`. Admin mở lại được ở trang Người dùng.
   * - verify_token_expires trống là tài khoản có từ trước khi có bước xác minh email (dùng web được ngay, lúc đó đăng ký
   *   không ghi last_login_at): không đụng tới.
   * - updated_at: admin vừa mở lại thì người đó có đủ thời gian xác minh, đêm sau không bị tắt lại.
   */
  async disableAbandonedUsers(before) {
    const result = await database.query(
      `UPDATE users SET is_active = false
       WHERE email_verified_at IS NULL AND last_login_at IS NULL AND google_sub IS NULL
         AND role = 'user' AND is_active
         AND verify_token_expires < $1 AND updated_at AT TIME ZONE 'UTC' < $1`,
      [before]
    );
    return result.rowCount;
  }
}

export default new CleanupModel();
