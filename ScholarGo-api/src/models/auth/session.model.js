import * as database from '~/configs/database.config.js';
import { MAX_ACTIVE_SESSIONS, SESSION_TOUCH_INTERVAL_SECONDS } from '~/constants/auth.js';

class SessionModel {
  async createWithLimit({ sessionId, userId, refreshTokenHash, expiresAt, deviceName }) {
    const client = await database.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
      await client.query(
        `UPDATE user_sessions SET revoked_at = now(), revoked_reason = 'device_limit'
         WHERE id IN (SELECT id FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL
         AND expires_at > now() ORDER BY last_used_at DESC OFFSET $2)`,
        [userId, MAX_ACTIVE_SESSIONS - 1]
      );
      const { rows } = await client.query(
        `INSERT INTO user_sessions (id, user_id, refresh_token_hash, expires_at, device_name)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, user_id, refresh_token_hash, expires_at`,
        [sessionId, userId, refreshTokenHash, expiresAt, deviceName]
      );
      await client.query('COMMIT');
      return rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  findById(id) {
    return database.queryOne(
      `SELECT id, user_id, refresh_token_hash, previous_token_hash, rotated_at, revoked_at, expires_at
       FROM user_sessions WHERE id = $1`,
      [id]
    );
  }

  // Một query tra theo khóa chính: phiên còn sống + role và trạng thái khóa mới nhất của chủ phiên.
  // CTE touched cập nhật last_used_at (không quá 1 lần / phút) trong cùng lượt gọi; SKIP LOCKED để request song song không xếp hàng chờ nhau cùng ghi một dòng, để "dùng gần nhất" phản ánh request thật
  findActiveWithUser(sessionId) {
    return database.queryOne(
      `WITH touched AS (
         UPDATE user_sessions SET last_used_at = now()
         WHERE id IN (
           SELECT id FROM user_sessions
           WHERE id = $1 AND revoked_at IS NULL AND expires_at > now()
             AND last_used_at < now() - make_interval(secs => $2)
           FOR UPDATE SKIP LOCKED)
       )
       SELECT s.id, s.user_id, u.role, u.is_active, u.email_verified_at
       FROM user_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [sessionId, SESSION_TOUCH_INTERVAL_SECONDS]
    );
  }

  async rotate(id, { refreshTokenHash, previousTokenHash, expiresAt, currentTokenHash }) {
    return database.queryOne(
      `UPDATE user_sessions SET refresh_token_hash = $2, previous_token_hash = $3,
       rotated_at = now(), expires_at = $4, last_used_at = now()
       WHERE id = $1 AND revoked_at IS NULL AND refresh_token_hash = $5 RETURNING id`,
      [id, refreshTokenHash, previousTokenHash, expiresAt, currentTokenHash]
    );
  }

  revoke(id, reason) {
    return database.queryOne(
      `UPDATE user_sessions SET revoked_at = now(), revoked_reason = $2
       WHERE id = $1 AND revoked_at IS NULL RETURNING id`,
      [id, reason]
    );
  }

  revokeForUser(id, userId, reason) {
    return database.queryOne(
      `UPDATE user_sessions SET revoked_at = now(), revoked_reason = $3
       WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL RETURNING id`,
      [id, userId, reason]
    );
  }

  async revokeAllForUser(userId, reason) {
    const result = await database.query(
      `UPDATE user_sessions SET revoked_at = now(), revoked_reason = $2
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId, reason]
    );
    return result.rowCount;
  }

  // Thu hồi mọi phiên của user trừ phiên đang dùng (đổi mật khẩu thì các máy khác bị đá)
  async revokeOthersForUser(userId, sessionId, reason) {
    const result = await database.query(
      `UPDATE user_sessions SET revoked_at = now(), revoked_reason = $3
       WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL`,
      [userId, sessionId, reason]
    );
    return result.rowCount;
  }

  listActive(userId) {
    return database.query(
      `SELECT id, device_name, last_used_at, created_at FROM user_sessions
       WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
       ORDER BY last_used_at DESC LIMIT $2`,
      [userId, MAX_ACTIVE_SESSIONS]
    ).then(result => result.rows);
  }

  // Xóa phiên hết dùng được, chép lần dùng gần nhất sang users.last_seen_at trong cùng câu lệnh: mail mời quay lại
  // cần biết người đó vắng từ hôm nào kể cả khi phiên không còn
  async deleteOld() {
    const { rows } = await database.query(
      `WITH removed AS (
         DELETE FROM user_sessions WHERE expires_at < now() OR revoked_at < now() - interval '7 days'
         RETURNING user_id, last_used_at
       ), latest AS (
         SELECT user_id, max(last_used_at) AS last_used FROM removed GROUP BY user_id
       ), saved AS (
         UPDATE users u SET last_seen_at = GREATEST(u.last_seen_at, l.last_used)
         FROM latest l WHERE u.id = l.user_id
       )
       SELECT count(*)::int AS removed_count FROM removed`
    );
    return rows[0].removed_count;
  }
}

export default new SessionModel();