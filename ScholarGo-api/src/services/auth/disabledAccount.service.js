import { sendDisabledLoginEmail } from '~/configs/email.js';
import { AppError, authorization } from '~/constants/errors.js';
import { vnToday } from '~/utils/deadline.js';
import authModel from '~/models/auth/auth.model.js';

/**
 * Tài khoản bị vô hiệu hóa (is_active = false: admin khóa, hoặc lượt dọn đêm tắt vì đăng ký rồi bỏ dở) mà chủ của nó
 * quay lại đăng nhập. Web chưa có chat với admin nên gửi mail báo admin mở lại.
 */
class DisabledAccountService {
  // Người đã báo admin và ngày báo: mỗi người tối đa một mail mỗi ngày, bấm đăng nhập liên tục không làm ngập hộp thư.
  // Giữ trong bộ nhớ là đủ: server khởi động lại thì cùng lắm admin nhận thêm một mail
  #notifiedDays = new Map();

  /** Chỉ gọi khi đã chắc đúng chủ tài khoản (đúng mật khẩu, Google, link đặt lại mật khẩu). Luôn ném ACCOUNT_LOCKED. */
  reject(user) {
    this.#notifyAdmins(user); // không await: gửi mail nền, người dùng nhận câu báo ngay
    throw new AppError(authorization.ACCOUNT_LOCKED);
  }

  // try/catch có chủ ý: mail lỗi không được đổi câu báo đăng nhập; bỏ dấu để lần đăng nhập sau báo lại
  async #notifyAdmins({ id, email }) {
    const today = vnToday();
    if (this.#notifiedDays.get(id) === today) return;

    this.#notifiedDays.set(id, today);
    try {
      const adminEmails = await authModel.findActiveAdminEmails();
      await Promise.all(adminEmails.map(adminEmail => sendDisabledLoginEmail(adminEmail, email)));
    } catch (err) {
      this.#notifiedDays.delete(id);
      console.warn('[Auth] Không báo được admin về tài khoản bị vô hiệu hóa:', err.code ?? err.message);
    }
  }
}

export default new DisabledAccountService();
