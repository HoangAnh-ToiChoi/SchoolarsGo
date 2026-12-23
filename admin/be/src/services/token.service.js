import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

import { getAuthSecrets, jwtConfig } from '~/configs/jwt.config.js';
import { ACCESS_AUDIENCE, REFRESH_AUDIENCE } from '~/constants/auth.js';
import { AppError, authorization } from '~/constants/errors.js';

class TokenService {
  #secrets = getAuthSecrets();

  signAccess({ userId, sessionId }) {
    const options = { algorithm: jwtConfig.algorithm, expiresIn: jwtConfig.accessExpiresIn, audience: ACCESS_AUDIENCE };
    return jwt.sign({ sub: userId, sid: sessionId }, this.#secrets.accessSecret, options);
  }

  signRefresh({ userId, sessionId }) {
    const options = { algorithm: jwtConfig.algorithm, expiresIn: jwtConfig.refreshExpiresIn, audience: REFRESH_AUDIENCE };
    return jwt.sign({ sub: userId, sid: sessionId, jti: crypto.randomUUID() }, this.#secrets.refreshSecret, options);
  }

  verifyAccess(token) {
    return this.#verify(token, this.#secrets.accessSecret, ACCESS_AUDIENCE, {
      expired: authorization.ACCESS_TOKEN_EXPIRED,
      invalid: authorization.ACCESS_TOKEN_INVALID,
    });
  }

  verifyRefresh(token) {
    return this.#verify(token, this.#secrets.refreshSecret, REFRESH_AUDIENCE, {
      expired: authorization.REFRESH_TOKEN_EXPIRED,
      invalid: authorization.REFRESH_TOKEN_INVALID,
    });
  }

  hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  #verify(token, secret, audience, errors) {
    try {
      return jwt.verify(token, secret, { algorithms: [jwtConfig.algorithm], audience });
    } catch (error) {
      const definition = error.name === 'TokenExpiredError' ? errors.expired : errors.invalid;
      throw new AppError(definition);
    }
  }
}

export default new TokenService();
