import { OAuth2Client } from 'google-auth-library';

import { getGoogleClientId } from '~/configs/google.config.js';
import { ADMIN_ROLE } from '~/constants/auth.js';
import { AppError, authorization } from '~/constants/errors.js';
import userModel from '~/models/user.model.js';
import sessionService from './session.service.js';

/**
 * Đăng nhập admin bằng Google. Khác web sinh viên: KHÔNG tạo tài khoản, KHÔNG nối Google vào tài khoản mật khẩu.
 * Chỉ nhận tài khoản đã nối Google từ web sinh viên (users.google_sub) và đang có quyền admin.
 */
class GoogleAuthService {
  #client = new OAuth2Client();

  async login(credential, userAgent) {
    const clientId = getGoogleClientId();
    if (!clientId) throw new AppError(authorization.GOOGLE_NOT_CONFIGURED);

    const sub = await this.#verify(credential, clientId);
    const user = await userModel.findCredentialsByGoogleSub(sub);
    // Chưa nối Google hay là tài khoản sinh viên đều nhận cùng một câu: không dò được ai là admin
    if (user?.role !== ADMIN_ROLE) throw new AppError(authorization.GOOGLE_NOT_ADMIN);
    if (!user.is_active) throw new AppError(authorization.ACCOUNT_LOCKED);

    await userModel.updateLastLogin(user.id);
    return sessionService.start(user, userAgent);
  }

  // Thư viện Google kiểm chữ ký, hạn, nơi cấp và client ID. Token hỏng / giả / của app khác → null (giá trị dự phòng có chủ ý)
  async #verify(credential, clientId) {
    const ticket = await this.#client.verifyIdToken({ idToken: credential, audience: clientId }).catch(() => null);
    const payload = ticket?.getPayload();
    if (!payload?.sub || payload.email_verified !== true) throw new AppError(authorization.GOOGLE_TOKEN_INVALID);

    return payload.sub;
  }
}

export default new GoogleAuthService();
