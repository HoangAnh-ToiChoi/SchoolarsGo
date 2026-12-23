import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

import { getAuthSecrets, jwtConfig } from '~/configs/jwt.config.js';
import { ACCESS_AUDIENCE, LEGACY_NO_AUDIENCE_UNTIL_MS, REFRESH_AUDIENCE } from '~/constants/auth.js';
import { AppError, authorization } from '~/constants/errors.js';

class TokenService {
  constructor() {
    ({ accessSecret: this.accessSecret, refreshSecret: this.refreshSecret } = getAuthSecrets());
  }

  signAccess({ userId, sessionId, role }) {
    const options = { algorithm: jwtConfig.algorithm, expiresIn: jwtConfig.accessExpiresIn, audience: ACCESS_AUDIENCE };
    return jwt.sign({ sub: userId, sid: sessionId, role }, this.accessSecret, options);
  }

  verifyAccess(token) {
    try {
      const payload = jwt.verify(token, this.accessSecret, { algorithms: [jwtConfig.algorithm] });
      this.#assertAudience(payload, ACCESS_AUDIENCE);
      return payload;
    } catch (error) {
      throw new AppError(error.name === 'TokenExpiredError' ? authorization.ACCESS_TOKEN_EXPIRED : authorization.ACCESS_TOKEN_INVALID);
    }
  }

  signRefresh({ userId, sessionId }) {
    const options = { algorithm: jwtConfig.algorithm, expiresIn: jwtConfig.refreshExpiresIn, audience: REFRESH_AUDIENCE };
    return jwt.sign({ sub: userId, sid: sessionId, jti: crypto.randomUUID() }, this.refreshSecret, options);
  }

  verifyRefresh(token) {
    try {
      const payload = jwt.verify(token, this.refreshSecret, { algorithms: [jwtConfig.algorithm] });
      this.#assertAudience(payload, REFRESH_AUDIENCE);
      return payload;
    } catch (error) {
      throw new AppError(error.name === 'TokenExpiredError' ? authorization.REFRESH_TOKEN_EXPIRED : authorization.REFRESH_TOKEN_INVALID);
    }
  }

  hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  // Token cấp trước khi có aud chưa có claim này: chỉ nhận tới LEGACY_NO_AUDIENCE_UNTIL_MS, sau mốc đó bắt buộc aud.
  #assertAudience(payload, expected) {
    if (payload.aud === undefined && Date.now() < LEGACY_NO_AUDIENCE_UNTIL_MS) return;
    if (payload.aud !== expected) throw new jwt.JsonWebTokenError('audience không khớp');
  }
}

export default new TokenService();
