import * as database from '~/configs/database.config.js';

// Trạng thái khóa đăng nhập nằm ở bảng users (migration 021). Dùng pg vì cần cập nhật nguyên tử
// (tăng bộ đếm, so sánh rồi đổi mức khóa), supabase-js không làm được trong một câu lệnh.
class LoginLockModel {
  // Tăng nguyên tử: nhiều request sai cùng lúc không làm mất lần đếm
  addFailure(userId) {
    return database.queryOne(
      `UPDATE users SET failed_login_count = failed_login_count + 1
       WHERE id = $1 RETURNING failed_login_count, login_lock_level`,
      [userId]
    );
  }

  // Chỉ một request thắng (so sánh mức khóa cũ): các request sai đồng thời không khóa chồng nhiều lần
  escalate(userId, fromLevel, { lockedUntil, blockedAt }) {
    return database.queryOne(
      `UPDATE users SET login_lock_level = $2::int + 1, failed_login_count = 0,
         login_locked_until = $3, login_blocked_at = $4
       WHERE id = $1 AND login_lock_level = $2::int RETURNING login_lock_level`,
      [userId, fromLevel, lockedUntil, blockedAt]
    );
  }

  // Chỉ ghi khi đang có trạng thái, để đăng nhập đúng bình thường không tốn thêm một lần ghi
  reset(userId) {
    return database.queryOne(
      `UPDATE users SET failed_login_count = 0, login_lock_level = 0,
         login_locked_until = NULL, login_blocked_at = NULL
       WHERE id = $1 AND (failed_login_count > 0 OR login_lock_level > 0
         OR login_locked_until IS NOT NULL OR login_blocked_at IS NOT NULL)
       RETURNING id`,
      [userId]
    );
  }
}

export default new LoginLockModel();
